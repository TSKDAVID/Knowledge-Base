"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { RequireAuth } from "@/components/AuthProvider";
import { getArticleBySlug, withHeadingIds, type Article } from "@/lib/storage";
import ProseView from "@/components/ProseView";
import DeleteButton from "@/components/DeleteButton";

function ArticleContent() {
  const searchParams = useSearchParams();
  const slug = searchParams.get("slug") ?? "";
  const [article, setArticle] = useState<Article | null | undefined>(undefined);

  useEffect(() => {
    let mounted = true;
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

  const { html, toc } = withHeadingIds(article.html);

  return (
    <div className="container narrow">
      <Link href="/" className="back">← Back to search</Link>
      <article>
        <header className="article-head">
          {article.category && <span className="pill cat">{article.category}</span>}
          <h1>{article.title}</h1>
          {article.summary && <p className="lede">{article.summary}</p>}
          {(article.admin_path || article.requires || article.access_level || article.access_notes) && (
            <dl className="facts">
              {article.admin_path && (
                <>
                  <dt>Where in the admin</dt>
                  <dd>
                    {article.admin_path.split(">").map((x, i) => (
                      <span key={i}>
                        {i > 0 && " › "}
                        <kbd>{x.trim()}</kbd>
                      </span>
                    ))}
                  </dd>
                </>
              )}
              {article.access_level && (
                <>
                  <dt>Access needed</dt>
                  <dd><strong>{article.access_level}</strong></dd>
                </>
              )}
              {article.access_notes && (
                <>
                  <dt>Permissions</dt>
                  <dd>{article.access_notes}</dd>
                </>
              )}
              {article.requires && (
                <>
                  <dt>Requires</dt>
                  <dd>{article.requires}</dd>
                </>
              )}
            </dl>
          )}
          <div className="meta">
            Updated{" "}
            {new Date(article.updated_at).toLocaleDateString(undefined, {
              year: "numeric",
              month: "short",
              day: "numeric",
            })}
            {article.tags.map((t) => (
              <span key={t} className="pill">{t}</span>
            ))}
          </div>
          <div className="actions">
            <Link href={`/edit?slug=${encodeURIComponent(article.slug)}`} className="btn">Edit</Link>
            <DeleteButton id={article.id} />
          </div>
        </header>
        {toc.length >= 3 && (
          <nav className="toc">
            <strong>On this page</strong>
            {toc.map((t) => (
              <a key={t.id} href={`#${t.id}`} className={t.level === 3 ? "sub" : ""}>
                {t.text}
              </a>
            ))}
          </nav>
        )}
        <ProseView html={html} />
      </article>
    </div>
  );
}

export default function ArticlePage() {
  return (
    <RequireAuth>
      <Suspense fallback={<div className="container narrow"><p className="empty">Loading…</p></div>}>
        <ArticleContent />
      </Suspense>
    </RequireAuth>
  );
}
