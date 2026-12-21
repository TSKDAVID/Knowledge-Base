import { supabase } from "./supabase";

export const SHOPIFY_CATEGORIES = [
  "Store setup", "Theme customization", "Liquid & sections", "Metafields & metaobjects", "Apps & integrations",
  "Custom apps & API", "Checkout & payments", "Products & collections", "Shipping & taxes", "Markets & languages",
  "Migration & imports", "Performance & SEO", "Domains & email", "Access & permissions", "Client workflow", "Troubleshooting",
];

export type Section = "client" | "dev";
export type Kind = "guide" | "snippet";

export const DEV_CATEGORIES = [
  "Bug fixes", "Errors & debugging", "Setup & environment", "Liquid & themes", "Shopify APIs & apps",
  "Frontend & CSS", "JavaScript", "Git & deployment", "Performance", "Tooling & CLI", "Backend & database", "How-to",
];

export const SNIPPET_LANGS = [
  "liquid", "javascript", "typescript", "css", "html", "json", "graphql", "bash", "powershell", "python", "sql", "php", "ruby", "text",
];

export function categoriesFor(section: Section): string[] {
  return section === "dev" ? DEV_CATEGORIES : SHOPIFY_CATEGORIES;
}

export type Article = {
  section: Section;
  kind: Kind;
  language: string;
  code: string;
  id: number;
  slug: string;
  title: string;
  summary: string;
  category: string;
  admin_path: string;
  requires: string;
  access_level: string;
  access_notes: string;
  tags: string[];
  html: string;
  text: string;
  created_at: string;
  updated_at: string;
};

export type ArticleInput = {
  section?: Section;
  kind?: Kind;
  language?: string;
  code?: string;
  title: string;
  summary?: string;
  category?: string;
  admin_path?: string;
  requires?: string;
  access_level?: string;
  access_notes?: string;
  tags?: string[];
  html: string;
};

function slugify(s: string) {
  return (
    s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 80) ||
    "article"
  );
}

export function cleanHtml(html: string): string {
  const withoutOpen = html.replace(/<details([^>]*?)\sopen(="[^"]*")?/g, "<details$1");
  if (typeof window === "undefined" || typeof DOMParser === "undefined") return withoutOpen;
  const doc = new DOMParser().parseFromString(withoutOpen, "text/html");
  doc.querySelectorAll("script, iframe, object, embed, style, link, meta").forEach((el) => el.remove());
  doc.querySelectorAll("*").forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim().toLowerCase();
      if (name.startsWith("on")) {
        el.removeAttribute(attr.name);
      } else if ((name === "href" || name === "src") && val.startsWith("javascript:")) {
        el.removeAttribute(attr.name);
      }
    }
    if (el.tagName === "A") {
      el.setAttribute("rel", "noopener noreferrer");
    }
  });
  return doc.body.innerHTML;
}

export function toText(html: string): string {
  const spaced = html.replace(/<\/(p|li|h[1-6]|tr|blockquote|div)>/gi, "$&\n");
  if (typeof window !== "undefined" && typeof DOMParser !== "undefined") {
    const doc = new DOMParser().parseFromString(spaced, "text/html");
    return (doc.body.textContent ?? "")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }
  return spaced
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function withHeadingIds(html: string) {
  const toc: { id: string; text: string; level: number }[] = [];
  const out = html.replace(/<h([23])([^>]*)>([\s\S]*?)<\/h\1>/g, (_m, lvl, attrs, inner) => {
    const text = toText(inner).replace(/\n/g, " ");
    let id = slugify(text);
    let n = 2;
    while (toc.some((t) => t.id === id)) id = `${slugify(text)}-${n++}`;
    toc.push({ id, text, level: Number(lvl) });
    return `<h${lvl}${attrs} id="${id}">${inner}</h${lvl}>`;
  });
  return { html: out, toc };
}

function normalizeRow(r: Record<string, unknown>): Article {
  const rawTags = r.tags;
  const tags = Array.isArray(rawTags)
    ? rawTags.map(String)
    : typeof rawTags === "string"
      ? (JSON.parse(rawTags || "[]") as string[])
      : [];
  return {
    section: r.section === "dev" ? "dev" : "client",
    kind: r.kind === "snippet" ? "snippet" : "guide",
    language: String(r.language ?? ""),
    code: String(r.code ?? ""),
    id: Number(r.id),
    slug: String(r.slug ?? ""),
    title: String(r.title ?? ""),
    summary: String(r.summary ?? ""),
    category: String(r.category ?? ""),
    admin_path: String(r.admin_path ?? ""),
    requires: String(r.requires ?? ""),
    access_level: String(r.access_level ?? ""),
    access_notes: String(r.access_notes ?? ""),
    tags,
    html: String(r.html ?? ""),
    text: String(r.text ?? ""),
    created_at: String(r.created_at ?? ""),
    updated_at: String(r.updated_at ?? ""),
  };
}

const LIST_COLUMNS =
  "id,slug,title,summary,category,admin_path,requires,access_level,access_notes,tags,text,section,kind,language,code,created_at,updated_at";
let cache: Article[] | null = null;
let inflight: Promise<Article[]> | null = null;
const articleCache = new Map<string, Promise<Article | null>>();
const LIST_KEY = "kc-list-v1";

export function invalidateArticles() {
  cache = null;
  articleCache.clear();
  try {
    localStorage.removeItem(LIST_KEY);
  } catch {}
}

/** Instant (synchronous) list from the last visit, so the page can render before the network answers. */
export function readCachedList(): Article[] | null {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(LIST_KEY);
    return raw ? (JSON.parse(raw) as Article[]) : null;
  } catch {
    return null;
  }
}

// Lists everything except the heavy html column (it can contain base64 images).
// Memory-cached, de-duplicated while in flight, and persisted for instant rendering on the next visit.
export function listArticles(force = false): Promise<Article[]> {
  if (cache && !force) return Promise.resolve(cache);
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const { data, error } = await supabase
        .from("articles")
        .select(LIST_COLUMNS)
        .order("updated_at", { ascending: false })
        .limit(2000);
      if (error) throw error;
      cache = (data ?? []).map((r) => normalizeRow(r as Record<string, unknown>));
      try {
        const json = JSON.stringify(cache);
        if (json.length < 4_000_000) localStorage.setItem(LIST_KEY, json);
      } catch {}
      return cache;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** Start loading an article's full body early (hover / focus / touch on a result). */
export function prefetchArticle(slug: string) {
  void getArticleBySlug(slug);
}

export function customCategories(all: Article[], section: Section): string[] {
  const custom = all.filter((a) => a.section === section).map((a) => a.category).filter(Boolean);
  return [...new Set([...categoriesFor(section), ...custom])];
}

export async function listCategories(section: Section = "client"): Promise<string[]> {
  const all = await listArticles();
  const custom = all.filter((a) => a.section === section).map((a) => a.category).filter(Boolean);
  return [...new Set([...categoriesFor(section), ...custom])];
}

export function getArticleBySlug(slug: string): Promise<Article | null> {
  const hit = articleCache.get(slug);
  if (hit) return hit;
  const p = (async () => {
    const { data, error } = await supabase.from("articles").select("*").eq("slug", slug).maybeSingle();
    if (error || !data) {
      articleCache.delete(slug);
      return null;
    }
    return normalizeRow(data as Record<string, unknown>);
  })();
  articleCache.set(slug, p);
  return p;
}

async function uniqueSlug(title: string, ignoreId?: number): Promise<string> {
  const base = slugify(title);
  let slug = base;
  let n = 2;
  for (;;) {
    const { data } = await supabase.from("articles").select("id").eq("slug", slug).maybeSingle();
    if (!data || Number(data.id) === ignoreId) return slug;
    slug = `${base}-${n++}`;
  }
}

export async function saveArticle(input: ArticleInput, id?: number): Promise<Article> {
  const title = input.title.trim() || "Untitled";
  const html = cleanHtml(input.html);
  const text = toText(html);
  const tags = (input.tags ?? []).map((t) => t.trim()).filter(Boolean);
  const slug = await uniqueSlug(title, id);
  const now = new Date().toISOString();

  const section: Section = input.section === "dev" ? "dev" : "client";
  const kind: Kind = section === "dev" && input.kind === "snippet" ? "snippet" : "guide";
  const payload = {
    section,
    kind,
    language: (input.language ?? "").trim(),
    code: input.code ?? "",
    slug,
    title,
    summary: (input.summary ?? "").trim(),
    category: (input.category ?? "").trim(),
    admin_path: (input.admin_path ?? "").trim(),
    requires: (input.requires ?? "").trim(),
    access_level: (input.access_level ?? "").trim(),
    access_notes: (input.access_notes ?? "").trim(),
    tags,
    html,
    text,
    updated_at: now,
  };

  if (id !== undefined) {
    const { data, error } = await supabase.from("articles").update(payload).eq("id", id).select().single();
    if (error) throw error;
    invalidateArticles();
    return normalizeRow(data as Record<string, unknown>);
  }

  const { data: userData } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from("articles")
    .insert({ ...payload, author_id: userData.user?.id ?? null, created_at: now })
    .select()
    .single();
  if (error) throw error;
  invalidateArticles();
  return normalizeRow(data as Record<string, unknown>);
}

export async function deleteArticle(id: number): Promise<void> {
  const { error } = await supabase.from("articles").delete().eq("id", id);
  if (error) throw error;
  invalidateArticles();
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.readAsDataURL(file);
  });
}
