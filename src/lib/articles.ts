import sanitizeHtml from "sanitize-html";
import { query, getArticleById, nowStamp, type Article } from "./db";
import { embedDocuments, toBlob } from "./embed";

export type ArticleInput = {
  title: string; summary?: string; category?: string; admin_path?: string; requires?: string; access_level?: string; access_notes?: string; tags?: string[]; html: string;
};

export function clean(html: string) {
  return sanitizeHtml(html.replace(/<details([^>]*?)\sopen(="[^"]*")?/g, "<details$1"), {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat([
      "img", "h1", "h2", "h3", "u", "mark", "span", "table", "thead", "tbody", "tr", "th", "td", "colgroup", "col", "label", "input", "div", "kbd", "details", "summary",
    ]),
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt", "title", "width", "height"],
      "*": ["style", "class", "id", "data-type", "data-checked", "data-callout", "colspan", "rowspan", "colwidth"],
      input: ["type", "checked", "disabled"],
    },
    allowedStyles: {
      "*": { color: [/^#[0-9a-f]{3,8}$/i, /^rgb/i], "text-align": [/^(left|right|center|justify)$/] },
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesByTag: { img: ["http", "https", "data"] },
    transformTags: { a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }) },
  });
}

export function toText(html: string) {
  return sanitizeHtml(html.replace(/<\/(p|li|h[1-6]|tr|blockquote|div)>/gi, "$&\n"), { allowedTags: [], allowedAttributes: {} })
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 80) || "article";
}
async function uniqueSlug(title: string, ignoreId?: number) {
  const base = slugify(title);
  let slug = base, n = 2;
  for (;;) {
    const r = (await query<{ id: number }>("SELECT id FROM articles WHERE slug = $1", [slug]))[0];
    if (!r || r.id === ignoreId) return slug;
    slug = `${base}-${n++}`;
  }
}

function makeChunks(a: { title: string; summary: string; category: string; admin_path: string; requires: string; access_level: string; access_notes: string; tags: string[]; text: string }) {
  const head = [a.title, a.summary].filter(Boolean).join(". ");
  const chunks: { kind: string; content: string }[] = [
    { kind: "meta", content: [head, a.category, a.admin_path && `Shopify admin: ${a.admin_path}`, a.requires, a.access_level && `Access required: ${a.access_level}`, a.access_notes, a.tags.join(", ")].filter(Boolean).join("\n") },
  ];
  const paras = a.text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  let buf = "";
  const flush = () => { if (buf.trim()) chunks.push({ kind: "body", content: `${a.title}: ${buf.trim()}` }); buf = ""; };
  for (const p of paras) {
    if ((buf + " " + p).split(/\s+/).length > 160) flush();
    buf += (buf ? "\n" : "") + p;
  }
  flush();
  return chunks;
}

export async function reindex(id: number) {
  const a = await getArticleById(id);
  if (!a) return;
  const chunks = makeChunks(a);
  let vecs: Float32Array[];
  try {
    vecs = await embedDocuments(chunks.map((c) => c.content));
  } catch (err) {
    // Saving must never depend on the AI model; the article stays searchable by word matching.
    console.error("Embedding failed; article saved without AI index:", err);
    await query("DELETE FROM chunks WHERE article_id = $1", [id]);
    return;
  }
  await query("DELETE FROM chunks WHERE article_id = $1", [id]);
  for (let i = 0; i < chunks.length; i++)
    await query("INSERT INTO chunks (article_id, kind, content, embedding) VALUES ($1,$2,$3,$4)", [id, chunks[i].kind, chunks[i].content, toBlob(vecs[i])]);
}

export async function saveArticle(input: ArticleInput, id?: number): Promise<Article> {
  const html = clean(input.html);
  const text = toText(html);
  const tags = JSON.stringify((input.tags ?? []).map((t) => t.trim()).filter(Boolean));
  const title = input.title.trim() || "Untitled";
  const f = [
    (input.summary ?? "").trim(), (input.category ?? "").trim(), (input.admin_path ?? "").trim(),
    (input.requires ?? "").trim(), (input.access_level ?? "").trim(), (input.access_notes ?? "").trim(),
  ];
  let rowId = id;
  if (id) {
    await query(
      "UPDATE articles SET slug=$1, title=$2, summary=$3, category=$4, admin_path=$5, requires=$6, access_level=$7, access_notes=$8, tags=$9, html=$10, text=$11, updated_at=$12 WHERE id=$13",
      [await uniqueSlug(title, id), title, ...f, tags, html, text, nowStamp(), id],
    );
  } else {
    const now = nowStamp();
    rowId = (await query<{ id: number }>(
      "INSERT INTO articles (slug, title, summary, category, admin_path, requires, access_level, access_notes, tags, html, text, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id",
      [await uniqueSlug(title), title, ...f, tags, html, text, now, now],
    ))[0].id;
  }
  await reindex(rowId!);
  return (await getArticleById(rowId!))!;
}

export function withHeadingIds(html: string) {
  const toc: { id: string; text: string; level: number }[] = [];
  const out = html.replace(/<h([23])([^>]*)>([\s\S]*?)<\/h\1>/g, (_m, lvl, attrs, inner) => {
    const text = toText(inner).replace(/\n/g, " ");
    let id = slugify(text), n = 2;
    while (toc.some((t) => t.id === id)) id = `${slugify(text)}-${n++}`;
    toc.push({ id, text, level: Number(lvl) });
    return `<h${lvl}${attrs} id="${id}">${inner}</h${lvl}>`;
  });
  return { html: out, toc };
}
