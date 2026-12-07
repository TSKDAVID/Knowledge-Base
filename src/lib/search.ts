import { db, listArticles, type Article } from "./db";
import { embedQuery, fromBlob, dot } from "./embed";

export type Hit = { article: Article; score: number; snippet: string; semantic: number; keyword: number };

const STOP = new Set("a an the to of and or in on for with is are was be it this that i my me how do does did can you your we our at as by from not no".split(" "));
const stem = (w: string) => w.replace(/(ing|ed|es|s)$/, "");
const tokens = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w)).map(stem);

function keywordScore(q: string[], a: Article) {
  if (!q.length) return 0;
  const title = new Set(tokens(a.title)), tagset = new Set(tokens(a.tags.join(" ") + " " + a.category + " " + a.summary));
  const body = new Set(tokens(a.text));
  let s = 0;
  for (const t of q) s += title.has(t) ? 1 : tagset.has(t) ? 0.7 : body.has(t) ? 0.4 : 0;
  return s / q.length;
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

export async function search(query: string, opts: { category?: string; limit?: number } = {}): Promise<Hit[]> {
  const q = query.trim();
  let articles = listArticles(1000);
  if (opts.category) articles = articles.filter((a) => a.category === opts.category);
  if (!q) return articles.slice(0, opts.limit ?? 50).map((article) => ({ article, score: 0, snippet: article.summary, semantic: 0, keyword: 0 }));

  const qv = await embedQuery(q);
  const qt = tokens(q);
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
    if (!b) continue;
    // Best matching chunk plus a small bonus for a second supporting chunk.
    const semantic = b.sim + 0.15 * Math.max(0, (second.get(article.id) ?? 0) - 0.4);
    const keyword = keywordScore(qt, article);
    const score = semantic + 0.25 * keyword;
    hits.push({
      article, score, semantic, keyword,
      snippet: b.kind === "body" ? snippetFor(b.content.replace(/^[^:]*: /, ""), qt) : article.summary || snippetFor(article.text, qt),
    });
  }
  hits.sort((a, b) => b.score - a.score);
  const relevant = hits.filter((h) => h.score >= 0.5 || h.keyword > 0);
  if (relevant.length) return relevant.slice(0, opts.limit ?? 20);
  return [];
  return hits.slice(0, opts.limit ?? 20);
}
