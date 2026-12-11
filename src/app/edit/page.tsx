"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { SHOPIFY_CATEGORIES, getArticleBySlug, listCategories, type Article } from "@/lib/storage";
import Editor from "@/components/Editor";

function EditContent() {
  const searchParams = useSearchParams();
  const slug = searchParams.get("slug") ?? "";
  const [article, setArticle] = useState<Article | null | undefined>(undefined);
  const [categories, setCategories] = useState<string[]>(SHOPIFY_CATEGORIES);

  useEffect(() => {
    setCategories(listCategories());
    setArticle(slug ? getArticleBySlug(slug) : null);
  }, [slug]);

  if (article === undefined) {
    return (
      <div className="container narrow">
        <p className="empty">Loading…</p>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="container narrow">
        <h1>Not found</h1>
        <p>
          <Link href="/">← Back to search</Link>
        </p>
      </div>
    );
  }

  return (
    <Editor
      categories={categories}
      article={{
        id: article.id,
        title: article.title,
        summary: article.summary,
        category: article.category,
        admin_path: article.admin_path,
        requires: article.requires,
        access_level: article.access_level,
        access_notes: article.access_notes,
        tags: article.tags,
        html: article.html,
      }}
    />
  );
}

export default function EditArticlePage() {
  return (
    <Suspense fallback={<div className="container narrow"><p className="empty">Loading…</p></div>}>
      <EditContent />
    </Suspense>
  );
}
