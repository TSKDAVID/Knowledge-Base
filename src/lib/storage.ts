import { supabase } from "./supabase";

export const SHOPIFY_CATEGORIES = [
  "Store setup", "Theme customization", "Liquid & sections", "Metafields & metaobjects", "Apps & integrations",
  "Custom apps & API", "Checkout & payments", "Products & collections", "Shipping & taxes", "Markets & languages",
  "Migration & imports", "Performance & SEO", "Domains & email", "Access & permissions", "Client workflow", "Troubleshooting",
];

export type Article = {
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

export async function listArticles(limit = 200): Promise<Article[]> {
  const { data, error } = await supabase
    .from("articles")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((r) => normalizeRow(r as Record<string, unknown>));
}

export async function listCategories(): Promise<string[]> {
  const { data } = await supabase.from("articles").select("category");
  const custom = (data ?? []).map((r) => String(r.category ?? "")).filter(Boolean);
  return [...new Set([...SHOPIFY_CATEGORIES, ...custom])];
}

export async function getArticleBySlug(slug: string): Promise<Article | null> {
  const { data, error } = await supabase.from("articles").select("*").eq("slug", slug).maybeSingle();
  if (error || !data) return null;
  return normalizeRow(data as Record<string, unknown>);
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

  const payload = {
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
    return normalizeRow(data as Record<string, unknown>);
  }

  const { data: userData } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from("articles")
    .insert({ ...payload, author_id: userData.user?.id ?? null, created_at: now })
    .select()
    .single();
  if (error) throw error;
  return normalizeRow(data as Record<string, unknown>);
}

export async function deleteArticle(id: number): Promise<void> {
  const { error } = await supabase.from("articles").delete().eq("id", id);
  if (error) throw error;
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.readAsDataURL(file);
  });
}
