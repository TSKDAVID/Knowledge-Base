import { NextResponse } from "next/server";
import { search } from "@/lib/search";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function GET(req: Request) {
  const u = new URL(req.url);
  const { hits, mode, notice } = await search(u.searchParams.get("q") ?? "", {
    category: u.searchParams.get("category") || undefined,
    ai: u.searchParams.get("ai") !== "0",
  });
  return NextResponse.json({
    mode, notice,
    hits: hits.map((h) => ({
      slug: h.article.slug, title: h.article.title, summary: h.article.summary, category: h.article.category,
      tags: h.article.tags, updated_at: h.article.updated_at, snippet: h.snippet, score: h.score,
    })),
  });
}
