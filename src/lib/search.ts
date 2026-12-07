import { db, listArticles, type Article } from "./db";
import { embedQuery, fromBlob, dot } from "./embed";

export type Hit = { article: Article; score: number; snippet: string; semantic: number; keyword: number };
export type SearchResult = { hits: Hit[]; mode: "ai" | "keyword"; notice?: string };

const STOP = new Set("a an the to of and or in on for with is are was be it this that i my me how do does did can you your we our at as by from not no".split(" "));
const SYNONYMS: Record<string, string[]> = {
  pdp: ["product", "page"], plp: ["collection", "page"], sku: ["variant", "inventory"], colour: ["color"],
  theme: ["template", "liquid"], template: ["theme"], liquid: ["theme", "template"],
  checkout: ["cart", "payment"], refund: ["return", "chargeback"], return: ["refund"],
  discount: ["coupon", "promo", "code"], coupon: ["discount"], promo: ["discount"],
  stock: ["inventory"], shipping: ["delivery", "rates"], delivery: ["shipping"],
  client: ["merchant", "store"], merchant: ["client"], tax: ["vat", "gst"], vat: ["tax"], app: ["plugin", "extension"], plugin: ["app"],
  domain: ["dns", "url"], staging: ["duplicate", "preview"], access: ["permission", "collaborator"], permission: ["access", "staff"], handoff: ["handover", "delivery"], api: ["graphql", "rest", "admin"], graphql: ["api"], section: ["block", "schema"], migrate: ["import", "migration"], import: ["migrate", "csv"], dns: ["domain"], metafield: ["custom", "field"], navigation: ["menu"], menu: ["navigation"],
};
const stem = (w: string) => w.replace(/(ing|ed|es|s)$/, "");
const rawTokens = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w));
const tokens = (s: string) => rawTokens(s).map(stem);
const expandQuery = (s: string) => rawTokens(s).flatMap((w) => [w, ...(SYNONYMS[w] ?? [])]).map(stem);

type Doc = { article: Article; fields: { tokens: string[]; weight: number }[]; len: number };

function buildDocs(articles: Article[]): Doc[] {
  return articles.map((article) => {
    const fields = [
      { tokens: tokens(article.title), weight: 4 },
      { tokens: tokens(article.tags.join(" ") + " " + article.category), weight: 3 },
      { tokens: tokens(article.summary), weight: 2 },
      { tokens: tokens(article.text), weight: 1 },
    ];
    return { article, fields, len: fields.reduce((n, f) => n + f.tokens.length, 0) };
  });
}

// Word-matching score (BM25-style): rare words count more, title/tag hits count more,
// and a typed prefix ("butt") or a close typo still matches.
function keywordScores(q: string[], articles: Article[]): Map<number, number> {
  const docs = buildDocs(articles);
  const N = docs.length || 1;
  const avg = docs.reduce((n, d) => n + d.len, 0) / N || 1;
  const out = new Map<number, number>();
  const sets = docs.map((d) => d.fields.map((f) => new Set(f.tokens)));
  for (const t of new Set(q)) {
    const matches = (w: string) => w === t || (t.length >= 3 && w.startsWith(t)) || (t.length >= 5 && w.length >= 5 && editDistance(w, t) <= 1);
    const tf = docs.map((d, i) => {
      let f = 0;
      d.fields.forEach((fl, k) => {
        if (sets[i][k].size === 0) return;
        let c = 0;
        for (const w of fl.tokens) if (matches(w)) c++;
        f += c * fl.weight;
      });
      return f;
    });
    const df = tf.filter((f) => f > 0).length;
    if (!df) continue;
    const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
    docs.forEach((d, i) => {
      if (!tf[i]) return;
      const k1 = 1.4, b = 0.6;
      const sc = idf * ((tf[i] * (k1 + 1)) / (tf[i] + k1 * (1 - b + (b * d.len) / avg)));
      out.set(d.article.id, (out.get(d.article.id) ?? 0) + sc);
    });
  }
  return out;
}

function editDistance(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

function snippetFor(content: string, q: string[]) {
  const sents = content.split(/(?<=[.!?])\s+|\n+/).filter(Boolean);
  let best = sents[0] ?? "", bs = -1;
  for (const s of sents) {
    const ts = new Set(tokens(s));
    const sc = q.filter((t) => ts.has(t)).length;
    if (sc > bs) { bs = sc; best = s; }
  }
  return best.length > 220 ? best.slice(0, 220) + "…" : best;
}

const AI_TIMEOUT_MS = 120_000;
const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("AI search timed out")), ms))]);

function keywordSearch(q: string, articles: Article[], limit: number): Hit[] {
  const qt = expandQuery(q);
  const scores = keywordScores(qt, articles);
  const max = Math.max(0, ...scores.values());
  return articles
    .filter((a) => scores.has(a.id) && scores.get(a.id)! >= max * 0.15)
    .map((article) => {
      const raw = scores.get(article.id)!;
      return {
        article, semantic: 0, keyword: raw,
        // Normalised to 0..1 so the UI can label strength the same way in both modes.
        score: max ? (raw / max) * Math.min(1, 0.45 + raw / 6) : 0,
        snippet: article.summary || snippetFor(article.text, qt),
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export async function search(query: string, opts: { category?: string; limit?: number; ai?: boolean } = {}): Promise<SearchResult> {
  const q = query.trim();
  const limit = opts.limit ?? 20;
  let articles = listArticles(1000);
  if (opts.category) articles = articles.filter((a) => a.category === opts.category);
  if (!q) return { mode: "keyword", hits: articles.slice(0, 50).map((article) => ({ article, score: 0, snippet: article.summary, semantic: 0, keyword: 0 })) };

  const aiEnabled = opts.ai !== false && process.env.KC_AI !== "off";
  if (!aiEnabled) return { mode: "keyword", hits: keywordSearch(q, articles, limit) };

  try {
    return { mode: "ai", hits: await withTimeout(aiSearch(q, articles, limit), AI_TIMEOUT_MS) };
  } catch (err) {
    console.error("AI search failed, falling back to keyword search:", err);
    return { mode: "keyword", notice: "AI search is unavailable right now, so this used simple word matching.", hits: keywordSearch(q, articles, limit) };
  }
}

async function aiSearch(q: string, articles: Article[], limit: number): Promise<Hit[]> {
  const qv = await embedQuery(q);
  const qt = tokens(q);
  const kwScores = keywordScores(qt, articles);
  const kwMax = Math.max(0, ...kwScores.values());
  const rows = db.prepare("SELECT article_id, kind, content, embedding FROM chunks").all() as
    { article_id: number; kind: string; content: string; embedding: Buffer }[];
  const best = new Map<number, { sim: number; content: string; kind: string }>();
  const second = new Map<number, number>();
  for (const r of rows) {
    const sim = dot(qv, fromBlob(r.embedding));
    const cur = best.get(r.article_id);
    if (!cur || sim > cur.sim) {
      if (cur) second.set(r.article_id, cur.sim);
      best.set(r.article_id, { sim, content: r.content, kind: r.kind });
    } else if (sim > (second.get(r.article_id) ?? -1)) second.set(r.article_id, sim);
  }

  const hits: Hit[] = [];
  for (const article of articles) {
    const b = best.get(article.id);
    if (!b) {
      const kw = kwMax ? (kwScores.get(article.id) ?? 0) / kwMax : 0;
      if (kw > 0) hits.push({ article, score: 0.5 + 0.25 * kw, semantic: 0, keyword: kw, snippet: article.summary || snippetFor(article.text, qt) });
      continue;
    }
    // Best matching chunk plus a small bonus for a second supporting chunk.
    const semantic = b.sim + 0.15 * Math.max(0, (second.get(article.id) ?? 0) - 0.4);
    const keyword = kwMax ? (kwScores.get(article.id) ?? 0) / kwMax : 0;
    const score = semantic + 0.25 * keyword;
    hits.push({
      article, score, semantic, keyword,
      snippet: b.kind === "body" ? snippetFor(b.content.replace(/^[^:]*: /, ""), qt) : article.summary || snippetFor(article.text, qt),
    });
  }
  hits.sort((a, b) => b.score - a.score);
  return hits.filter((h) => h.score >= 0.5 || h.keyword >= 0.3).slice(0, limit);
}
