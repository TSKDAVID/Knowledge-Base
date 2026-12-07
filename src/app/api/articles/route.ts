import { NextResponse } from "next/server";
import { saveArticle } from "@/lib/articles";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(req: Request) {
  const body = await req.json();
  if (!body.title?.trim()) return NextResponse.json({ error: "Title is required" }, { status: 400 });
  const a = await saveArticle(body);
  return NextResponse.json({ slug: a.slug });
}
