"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { RequireAuth } from "@/components/AuthProvider";
import { useMode } from "@/components/ModeProvider";
import { categoriesFor, getArticleBySlug, listCategories, type Article } from "@/lib/storage";
import Editor from "@/components/Editor";

function EditContent() {
  const searchParams = useSearchParams();
  const slug = searchParams.get("slug") ?? "";
  const [article, setArticle] = useState<Article | null | undefined>(undefined);
  const [categories, setCategories] = useState<string[]>([]);
  const { showFor } = useMode();

  useEffect(() => {
    let mounted = true;
    if (!slug) {
      setArticle(null);
      return;
    }
    void getArticleBySlug(slug).then((a) => {
      if (!mounted) return;
      setArticle(a);
      if (a) {
        showFor(a.section, a.kind);
        setCategories(categoriesFor(a.section));
        void listCategories(a.section).then((c) => mounted && setCategories(c)).catch(() => {});
      }
    });
    return () => {
      mounted = false;
    };
  }, [slug, showFor]);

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
        section: article.section,
        kind: article.kind,
        language: article.language,
        code: article.code,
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
