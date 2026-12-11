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

const STORAGE_KEY = "kc_articles_v1";

const nowStamp = () => new Date().toISOString().slice(0, 19).replace("T", " ");

function slugify(s: string) {
  return (
    s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 80) ||
    "article"
  );
}

function readAll(): Article[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(articles: Article[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(articles));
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

export function listArticles(limit = 200): Article[] {
  return readAll()
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, limit);
}

export function listCategories(): string[] {
  const custom = readAll()
    .map((a) => a.category)
    .filter(Boolean);
  return [...new Set([...SHOPIFY_CATEGORIES, ...custom])];
}

export function getArticleBySlug(slug: string): Article | null {
  return readAll().find((a) => a.slug === slug) ?? null;
}

export function getArticleById(id: number): Article | null {
  return readAll().find((a) => a.id === id) ?? null;
}

export function saveArticle(input: ArticleInput, id?: number): Article {
  const all = readAll();
  const title = input.title.trim() || "Untitled";
  const html = cleanHtml(input.html);
  const text = toText(html);
  const tags = (input.tags ?? []).map((t) => t.trim()).filter(Boolean);
  const now = nowStamp();

  const baseSlug = slugify(title);
  let slug = baseSlug;
  let n = 2;
  while (all.some((a) => a.slug === slug && a.id !== id)) {
    slug = `${baseSlug}-${n++}`;
  }

  if (id !== undefined) {
    const idx = all.findIndex((a) => a.id === id);
    if (idx !== -1) {
      const updated: Article = {
        ...all[idx],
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
      all[idx] = updated;
      writeAll(all);
      return updated;
    }
  }

  const nextId = all.reduce((max, a) => Math.max(max, a.id), 0) + 1;
  const created: Article = {
    id: nextId,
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
    created_at: now,
    updated_at: now,
  };
  all.push(created);
  writeAll(all);
  return created;
}

export function deleteArticle(id: number): void {
  writeAll(readAll().filter((a) => a.id !== id));
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.readAsDataURL(file);
  });
}
