import { notFound } from "next/navigation";
import { getArticleBySlug, listCategories } from "@/lib/db";
import Editor from "@/components/Editor";

export const dynamic = "force-dynamic";

export default async function EditArticle({ params }: { params: Promise<{ slug: string }> }) {
  const a = getArticleBySlug((await params).slug);
  if (!a) notFound();
  return <Editor categories={listCategories()} article={{ id: a.id, title: a.title, summary: a.summary, category: a.category, tags: a.tags, html: a.html }} />;
}
