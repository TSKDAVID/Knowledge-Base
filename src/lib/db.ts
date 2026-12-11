import { DatabaseSync } from "node:sqlite";
import postgres from "postgres";
import fs from "node:fs";
import path from "node:path";

export const SHOPIFY_CATEGORIES = [
  "Store setup", "Theme customization", "Liquid & sections", "Metafields & metaobjects", "Apps & integrations",
  "Custom apps & API", "Checkout & payments", "Products & collections", "Shipping & taxes", "Markets & languages",
  "Migration & imports", "Performance & SEO", "Domains & email", "Access & permissions", "Client workflow", "Troubleshooting",
];

export const DATA_DIR = process.env.KC_DATA_DIR || path.join(process.cwd(), "data");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
try { if (!process.env.DATABASE_URL && fs.existsSync(".env.local")) process.loadEnvFile(".env.local"); } catch {}
export const DATABASE_URL = process.env.DATABASE_URL?.trim() || "";
export const usingCloud = !!DATABASE_URL;

export const nowStamp = () => new Date().toISOString().slice(0, 19).replace("T", " ");

type Params = unknown[];
type Driver = {
  query: (text: string, params: Params) => Promise<Record<string, unknown>[]>;
};

const PG_SCHEMA = `
CREATE TABLE IF NOT EXISTS articles (
  id SERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  admin_path TEXT NOT NULL DEFAULT '',
  requires TEXT NOT NULL DEFAULT '',
  access_level TEXT NOT NULL DEFAULT '',
  access_notes TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '[]',
  html TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS chunks (
  id SERIAL PRIMARY KEY,
  article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  content TEXT NOT NULL,
  embedding BYTEA NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chunks_article ON chunks(article_id);
CREATE TABLE IF NOT EXISTS uploads (
  name TEXT PRIMARY KEY,
  mime TEXT NOT NULL,
  data BYTEA NOT NULL
);
`;

const SQLITE_SCHEMA = `
CREATE TABLE IF NOT EXISTS articles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  admin_path TEXT NOT NULL DEFAULT '',
  requires TEXT NOT NULL DEFAULT '',
  access_level TEXT NOT NULL DEFAULT '',
  access_notes TEXT NOT NULL DEFAULT '',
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
CREATE TABLE IF NOT EXISTS uploads (
  name TEXT PRIMARY KEY,
  mime TEXT NOT NULL,
  data BLOB NOT NULL
);
`;

async function openPg(): Promise<Driver> {
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(DATABASE_URL);
  // prepare:false keeps this compatible with Supabase's pooled (transaction-mode) connections.
  const sql = postgres(DATABASE_URL, { ssl: local ? false : "require", max: 5, prepare: false, idle_timeout: 20, connect_timeout: 30 });
  await sql.unsafe(PG_SCHEMA);
  return { query: async (text, params) => (await sql.unsafe(text, params as never[])) as unknown as Record<string, unknown>[] };
}

async function openSqlite(): Promise<Driver> {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const conn = new DatabaseSync(path.join(DATA_DIR, "kc.db"));
  conn.exec("PRAGMA journal_mode = WAL");
  conn.exec("PRAGMA foreign_keys = ON");
  conn.exec(SQLITE_SCHEMA);
  const cols = (conn.prepare("PRAGMA table_info(articles)").all() as { name: string }[]).map((c) => c.name);
  for (const c of ["admin_path", "requires", "access_level", "access_notes"])
    if (!cols.includes(c)) conn.exec(`ALTER TABLE articles ADD COLUMN ${c} TEXT NOT NULL DEFAULT ''`);
  return {
    query: async (text, params) => {
      const sql = text.replace(/\$\d+/g, "?");
      const stmt = conn.prepare(sql);
      return (stmt.columns().length ? stmt.all(...(params as never[])) : (stmt.run(...(params as never[])), [])) as Record<string, unknown>[];
    },
  };
}

const g = globalThis as unknown as { __kcdriver?: Promise<Driver> };
const driver = () => (g.__kcdriver ??= usingCloud ? openPg() : openSqlite());

// Placeholders are $1, $2, ... in both databases.
export async function query<T = Record<string, unknown>>(text: string, params: Params = []): Promise<T[]> {
  return (await (await driver()).query(text, params)) as T[];
}

export type Article = {
  id: number; slug: string; title: string; summary: string; category: string; admin_path: string; requires: string;
  access_level: string; access_notes: string; tags: string[]; html: string; text: string; created_at: string; updated_at: string;
};

type Row = Omit<Article, "tags"> & { tags: string };
const toArticle = (r: Row): Article => ({ ...r, tags: JSON.parse(r.tags || "[]") });

export const getArticleBySlug = async (slug: string) => {
  const r = (await query<Row>("SELECT * FROM articles WHERE slug = $1", [slug]))[0];
  return r ? toArticle(r) : null;
};
export const getArticleById = async (id: number) => {
  const r = (await query<Row>("SELECT * FROM articles WHERE id = $1", [id]))[0];
  return r ? toArticle(r) : null;
};
export const listArticles = async (limit = 200) =>
  (await query<Row>("SELECT * FROM articles ORDER BY updated_at DESC LIMIT $1", [limit])).map(toArticle);
export const listCategories = async () =>
  (await query<{ category: string }>("SELECT DISTINCT category FROM articles WHERE category != '' ORDER BY category")).map((r) => r.category);
