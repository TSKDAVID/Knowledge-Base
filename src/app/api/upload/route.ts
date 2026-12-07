import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { query } from "@/lib/db";

export const runtime = "nodejs";
const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp" };
const MAX = 8 * 1024 * 1024;

export async function POST(req: Request) {
  const f = (await req.formData()).get("file");
  if (!(f instanceof File) || !EXT[f.type]) return NextResponse.json({ error: "Unsupported image" }, { status: 400 });
  if (f.size > MAX) return NextResponse.json({ error: "Image is larger than 8 MB" }, { status: 400 });
  const name = `${crypto.randomBytes(8).toString("hex")}.${EXT[f.type]}`;
  await query("INSERT INTO uploads (name, mime, data) VALUES ($1,$2,$3)", [name, f.type, Buffer.from(await f.arrayBuffer())]);
  return NextResponse.json({ url: `/uploads/${name}` });
}
