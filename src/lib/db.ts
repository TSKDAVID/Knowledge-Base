import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

export const SHOPIFY_CATEGORIES = [
  "Store setup", "Theme customization", "Liquid & sections", "Metafields & metaobjects", "Apps & integrations",
  "Custom apps & API", "Checkout & payments", "Products & collections", "Shipping & taxes", "Markets & languages",
  "Migration & imports", "Performance & SEO", "Domains & email", "Access & permissions", "Client workflow", "Troubleshooting",
];

export const DATA_DIR = process.env.KC_DATA_DIR || path.join(process.cwd(), "data");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const globalForDb = globalThis as unknown as { __kcdb?: Database.Database };

function open() {
  const conn = new Database(path.join(DATA_DIR, "kc.db"));
  conn.pragma("journal_mode = WAL");
  conn.pragma("foreign_keys = ON");
  conn.exec(`
    CREATE TABLE IF NOT EXISTS articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT '',
      tags TEXT NOT NULL DEFAULT '[]',
      html TEXT NOT NULL DEFAULT '',
      text TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS chunks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      content TEXT NOT NULL,
      embedding BLOB NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_chunks_article ON chunks(article_id);
  `);
  const cols = (conn.prepare("PRAGMA table_info(articles)").all() as { name: string }[]).map((c) => c.name);
  if (!cols.includes("admin_path")) conn.exec("ALTER TABLE articles ADD COLUMN admin_path TEXT NOT NULL DEFAULT ''");
  if (!cols.includes("requires")) conn.exec("ALTER TABLE articles ADD COLUMN requires TEXT NOT NULL DEFAULT ''");
  if (!cols.includes("access_level")) conn.exec("ALTER TABLE articles ADD COLUMN access_level TEXT NOT NULL DEFAULT ''");
  if (!cols.includes("access_notes")) conn.exec("ALTER TABLE articles ADD COLUMN access_notes TEXT NOT NULL DEFAULT ''");
  return conn;
}

export const db = globalForDb.__kcdb ?? (globalForDb.__kcdb = open());

export type Article = {
  id: number; slug: string; title: string; summary: string; category: string; admin_path: string; requires: string; access_level: string; access_notes: string;
  tags: string[]; html: string; text: string; created_at: string; updated_at: string;
};

type Row = Omit<Article, "tags"> & { tags: string };
const toArticle = (r: Row): Article => ({ ...r, tags: JSON.parse(r.tags || "[]") });

export const getArticleBySlug = (slug: string) => {
  const r = db.prepare("SELECT * FROM articles WHERE slug = ?").get(slug) as Row | undefined;
  return r ? toArticle(r) : null;
};
export const getArticleById = (id: number) => {
  const r = db.prepare("SELECT * FROM articles WHERE id = ?").get(id) as Row | undefined;
  return r ? toArticle(r) : null;
};
export const listArticles = (limit = 200) =>
  (db.prepare("SELECT * FROM articles ORDER BY updated_at DESC LIMIT ?").all(limit) as Row[]).map(toArticle);
export const listCategories = () =>
  (db.prepare("SELECT DISTINCT category FROM articles WHERE category != '' ORDER BY category").all() as { category: string }[]).map((r) => r.category);
