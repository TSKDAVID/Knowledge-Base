import type { Article } from "./storage";

export type Hit = {
  id: number;
  kind: Article["kind"];
  section: Article["section"];
  language: string;
  code: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  tags: string[];
  updated_at: string;
  snippet: string;
  score: number;
};

const STOP = new Set(
  "a an the to of and or in on for with is are was be it this that i my me how do does did can you your we our at as by from not no".split(" "),
);

const SYNONYMS: Record<string, string[]> = {
  pdp: ["product", "page"],
  plp: ["collection", "page"],
  sku: ["variant", "inventory"],
  colour: ["color"],
  theme: ["template", "liquid"],
  template: ["theme"],
  liquid: ["theme", "template"],
  checkout: ["cart", "payment"],
  refund: ["return", "chargeback"],
  return: ["refund"],
  discount: ["coupon", "promo", "code"],
  coupon: ["discount"],
  promo: ["discount"],
  stock: ["inventory"],
  shipping: ["delivery", "rates"],
  delivery: ["shipping"],
  client: ["merchant", "store"],
  merchant: ["client"],
  tax: ["vat", "gst"],
  vat: ["tax"],
  app: ["plugin", "extension"],
  plugin: ["app"],
  domain: ["dns", "url"],
  staging: ["duplicate", "preview"],
  access: ["permission", "collaborator"],
  permission: ["access", "staff"],
  handoff: ["handover", "delivery"],
  api: ["graphql", "rest", "admin"],
  graphql: ["api"],
  section: ["block", "schema"],
  migrate: ["import", "migration"],
  import: ["migrate", "csv"],
  dns: ["domain"],
  metafield: ["custom", "field"],
  navigation: ["menu"],
  menu: ["navigation"],
};

Object.assign(SYNONYMS, {
  bug: ["error", "fix", "issue"],
  error: ["bug", "exception", "fix"],
  fix: ["bug", "error", "solve"],
  js: ["javascript"],
  javascript: ["js"],
  ts: ["typescript"],
  typescript: ["ts"],
  py: ["python"],
  python: ["py"],
  sh: ["bash", "shell"],
  bash: ["shell", "sh"],
  env: ["environment", "setup"],
  setup: ["install", "config", "configure"],
  install: ["setup"],
  deploy: ["deployment", "publish"],
  cli: ["terminal", "command"],
  fetch: ["request", "ajax"],
  ajax: ["fetch", "request"],
  snippet: ["code"],
  css: ["style", "stylesheet"],
});

const stem = (w: string) => w.replace(/(ing|ed|es|s)$/, "");
const rawTokens = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOP.has(w));
const tokens = (s: string) => rawTokens(s).map(stem);
const expandQuery = (s: string) => rawTokens(s).flatMap((w) => [w, ...(SYNONYMS[w] ?? [])]).map(stem);

function editDistance(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[a.length][b.length];
}

function toHit(a: Article, snippet: string, score: number): Hit {
  return {
    id: a.id, kind: a.kind, section: a.section, language: a.language, code: a.code,
    slug: a.slug, title: a.title, summary: a.summary, category: a.category, tags: a.tags,
    updated_at: a.updated_at, snippet, score,
  };
}

function snippetFor(content: string, q: string[]) {
  const sents = content.split(/(?<=[.!?])\s+|\n+/).filter(Boolean);
  let best = sents[0] ?? "";
  let bs = -1;
  for (const s of sents) {
    const ts = new Set(tokens(s));
    const sc = q.filter((t) => ts.has(t)).length;
    if (sc > bs) {
      bs = sc;
      best = s;
    }
  }
  return best.length > 220 ? best.slice(0, 220) + "…" : best;
}

type Indexed = { article: Article; len: number; fields: { counts: Map<string, number>; weight: number }[] };
const indexCache = new WeakMap<Article, Indexed>();
function indexFor(article: Article): Indexed {
  let hit = indexCache.get(article);
  if (hit) return hit;
  const defs: [string, number][] = [
    [article.title, 4],
    [article.tags.join(" ") + " " + article.category + " " + article.language, 3],
    [article.summary + " " + article.admin_path, 2],
    [article.text, 1],
    [article.code, 1.5],
  ];
  let len = 0;
  const fields = defs.map(([text, weight]) => {
    const counts = new Map<string, number>();
    for (const t of tokens(text)) {
      counts.set(t, (counts.get(t) ?? 0) + 1);
      len++;
    }
    return { counts, weight };
  });
  hit = { article, len, fields };
  indexCache.set(article, hit);
  return hit;
}
// Pure-JS BM25-style keyword search with Shopify synonyms, prefix matching, and typo tolerance.
export function searchArticles(
  query: string,
  allArticles: Article[],
  opts: { category?: string; limit?: number } = {},
): Hit[] {
  const q = query.trim();
  const limit = opts.limit ?? 30;
  const articles = opts.category ? allArticles.filter((a) => a.category === opts.category) : allArticles;

  if (!q) {
    return articles.slice(0, limit).map((a) => toHit(a, a.summary, 0));
  }

  const qraw = [...new Set(rawTokens(q).flatMap((w) => [w, ...(SYNONYMS[w] ?? [])]))];
  if (qraw.length === 0) return [];
  const qt = qraw.map(stem);
  const lastRaw = rawTokens(q).slice(-1)[0];

  const docs = articles.map((article) => indexFor(article));

  const N = docs.length || 1;
  const avg = docs.reduce((n, d) => n + d.len, 0) / N || 1;
  const scores = new Map<number, number>();

  for (const r of qraw) {
    const s = stem(r);
    const typoOk = r.length >= 5;
    // The word being typed (last one) and synonyms/typos are matched loosely; everything else must be a clean prefix/stem.
    const matches = (w: string) =>
      w === s ||
      w === r ||
      (r.length >= 2 && w.startsWith(r)) ||
      (s.length >= 2 && w.startsWith(s)) ||
      (r.length >= 3 && w.includes(r)) ||
      (typoOk && w.length >= 5 && editDistance(w, s) <= 1);
    void lastRaw;
    const tf = docs.map((d) => {
      let f = 0;
      d.fields.forEach((fl) => {
        let c = 0;
        for (const [w, n] of fl.counts) if (matches(w)) c += n;
        f += c * fl.weight;
      });
      return f;
    });
    const df = tf.filter((f) => f > 0).length;
    if (!df) continue;
    const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
    docs.forEach((d, i) => {
      if (!tf[i]) return;
      const k1 = 1.4;
      const b = 0.6;
      const sc = idf * ((tf[i] * (k1 + 1)) / (tf[i] + k1 * (1 - b + (b * d.len) / avg)));
      scores.set(d.article.id, (scores.get(d.article.id) ?? 0) + sc);
    });
  }

  const max = Math.max(0, ...scores.values());
  return articles
    .filter((a) => scores.has(a.id) && scores.get(a.id)! >= max * 0.15)
    .map((a) => {
      const raw = scores.get(a.id)!;
      return toHit(a, a.summary || snippetFor(a.text || a.code, qt), max ? (raw / max) * Math.min(1, 0.45 + raw / 6) : 0);
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
