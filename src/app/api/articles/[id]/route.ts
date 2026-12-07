import { NextResponse } from "next/server";
import { saveArticle } from "@/lib/articles";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  if (!body.title?.trim()) return NextResponse.json({ error: "Title is required" }, { status: 400 });
  const a = await saveArticle(body, Number(id));
  return NextResponse.json({ slug: a.slug });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await query("DELETE FROM articles WHERE id = $1", [Number(id)]);
  return NextResponse.json({ ok: true });
}
