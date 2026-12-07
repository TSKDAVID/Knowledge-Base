import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { UPLOAD_DIR } from "@/lib/db";

export const runtime = "nodejs";
const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp" };

export async function POST(req: Request) {
  const f = (await req.formData()).get("file");
  if (!(f instanceof File) || !EXT[f.type]) return NextResponse.json({ error: "Unsupported image" }, { status: 400 });
  const name = `${crypto.randomBytes(8).toString("hex")}.${EXT[f.type]}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), Buffer.from(await f.arrayBuffer()));
  return NextResponse.json({ url: `/uploads/${name}` });
}
