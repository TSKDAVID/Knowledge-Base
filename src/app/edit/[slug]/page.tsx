import { notFound } from "next/navigation";
import { SHOPIFY_CATEGORIES, getArticleBySlug, listCategories } from "@/lib/db";
import Editor from "@/components/Editor";

export const dynamic = "force-dynamic";

export default async function EditArticle({ params }: { params: Promise<{ slug: string }> }) {
  const a = await getArticleBySlug((await params).slug);
  if (!a) notFound();
  return (
    <Editor
      categories={[...new Set([...SHOPIFY_CATEGORIES, ...(await listCategories())])]}
      article={{ id: a.id, title: a.title, summary: a.summary, category: a.category, admin_path: a.admin_path, requires: a.requires, access_level: a.access_level, access_notes: a.access_notes, tags: a.tags, html: a.html }}
    />
  );
}
