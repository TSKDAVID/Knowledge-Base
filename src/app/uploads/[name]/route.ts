import fs from "node:fs";
import path from "node:path";
import { UPLOAD_DIR, query } from "@/lib/db";

export const runtime = "nodejs";
const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", gif: "image/gif", webp: "image/webp" };
const headers = (mime: string) => ({ "Content-Type": mime, "Cache-Control": "public, max-age=31536000, immutable" });

export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!/^[a-f0-9]+\.(png|jpg|gif|webp)$/.test(name)) return new Response("Not found", { status: 404 });
  const row = (await query<{ mime: string; data: Buffer }>("SELECT mime, data FROM uploads WHERE name = $1", [name]))[0];
  if (row) return new Response(new Uint8Array(row.data), { headers: headers(row.mime) });
  const legacy = path.join(UPLOAD_DIR, name);
  if (fs.existsSync(legacy)) return new Response(new Uint8Array(fs.readFileSync(legacy)), { headers: headers(TYPES[name.split(".")[1]]) });
  return new Response("Not found", { status: 404 });
}
