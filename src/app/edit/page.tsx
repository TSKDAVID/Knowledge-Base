"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { RequireAuth } from "@/components/AuthProvider";
import { SHOPIFY_CATEGORIES, getArticleBySlug, listCategories, type Article } from "@/lib/storage";
import Editor from "@/components/Editor";

function EditContent() {
  const searchParams = useSearchParams();
  const slug = searchParams.get("slug") ?? "";
  const [article, setArticle] = useState<Article | null | undefined>(undefined);
  const [categories, setCategories] = useState<string[]>(SHOPIFY_CATEGORIES);

  useEffect(() => {
    let mounted = true;
    void listCategories().then((c) => { if (mounted) setCategories(c); }).catch(() => {});
    if (!slug) {
      setArticle(null);
      return;
    }
    void getArticleBySlug(slug).then((a) => {
      if (mounted) setArticle(a);
    });
    return () => {
      mounted = false;
    };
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
    <RequireAuth>
      <Suspense fallback={<div className="container narrow"><p className="empty">Loading…</p></div>}>
        <EditContent />
      </Suspense>
    </RequireAuth>
  );
}
