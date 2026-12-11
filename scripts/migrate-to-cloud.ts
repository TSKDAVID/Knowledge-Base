// Copies the local SQLite data (articles, AI index, images) into the cloud database in DATABASE_URL.
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { query, usingCloud, DATA_DIR } from "../src/lib/db";

(async () => {
  if (!usingCloud) { console.error("Set DATABASE_URL first (see README)."); process.exit(1); }
  const file = path.join(DATA_DIR, "kc.db");
  if (!fs.existsSync(file)) { console.log("No local data/kc.db found. Nothing to migrate."); process.exit(0); }
  const lite = new DatabaseSync(file, { readOnly: true });
  const articles = lite.prepare("SELECT * FROM articles ORDER BY id").all() as Record<string, unknown>[];
  let added = 0, skipped = 0;
  for (const a of articles) {
    const exists = await query("SELECT id FROM articles WHERE slug = $1", [a.slug]);
    if (exists.length) { skipped++; continue; }
    const id = (await query<{ id: number }>(
      "INSERT INTO articles (slug,title,summary,category,admin_path,requires,access_level,access_notes,tags,html,text,created_at,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id",
      [a.slug, a.title, a.summary, a.category, a.admin_path ?? "", a.requires ?? "", a.access_level ?? "", a.access_notes ?? "", a.tags, a.html, a.text, a.created_at, a.updated_at],
    ))[0].id;
    for (const c of lite.prepare("SELECT kind, content, embedding FROM chunks WHERE article_id = ?").all(a.id as number) as unknown as { kind: string; content: string; embedding: Buffer }[])
      await query("INSERT INTO chunks (article_id, kind, content, embedding) VALUES ($1,$2,$3,$4)", [id, c.kind, c.content, c.embedding]);
    added++;
  }
  let images = 0;
  const types: Record<string, string> = { png: "image/png", jpg: "image/jpeg", gif: "image/gif", webp: "image/webp" };
  const dir = path.join(DATA_DIR, "uploads");
  const hasUploads = lite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='uploads'").get();
  const rows = (hasUploads ? lite.prepare("SELECT name, mime, data FROM uploads").all() : []) as { name: string; mime: string; data: Buffer }[];
  const files = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
  for (const r of rows) { await query("INSERT INTO uploads (name,mime,data) VALUES ($1,$2,$3) ON CONFLICT (name) DO NOTHING", [r.name, r.mime, r.data]); images++; }
  for (const f of files) {
    const mime = types[f.split(".").pop() ?? ""];
    if (!mime) continue;
    await query("INSERT INTO uploads (name,mime,data) VALUES ($1,$2,$3) ON CONFLICT (name) DO NOTHING", [f, mime, fs.readFileSync(path.join(dir, f))]);
    images++;
  }
  console.log(`Migrated ${added} articles (${skipped} already in the cloud), ${images} images.`);
  process.exit(0);
})();
