"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { RequireAuth } from "@/components/AuthProvider";
import { getArticleBySlug, withHeadingIds, type Article } from "@/lib/storage";
import ProseView from "@/components/ProseView";
import DeleteButton from "@/components/DeleteButton";
import CopyButton from "@/components/CopyButton";
import SizeControls from "@/components/SizeControls";
import { highlightCode } from "@/lib/highlight";
import { useMode } from "@/components/ModeProvider";

function ArticleContent() {
  const searchParams = useSearchParams();
  const slug = searchParams.get("slug") ?? "";
  const [article, setArticle] = useState<Article | null | undefined>(undefined);
  const { showFor } = useMode();
  useEffect(() => {
    if (article) showFor(article.section, article.kind);
  }, [article, showFor]);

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
          {article.kind === "snippet" ? (
            <span className="type-chip snippet">Snippet · {article.language || "code"}</span>
          ) : (
            <>
              {article.section === "dev" && <span className="type-chip guide">Dev guide</span>}
              {article.category && <span className="pill cat">{article.category}</span>}
            </>
          )}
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
            <span className="size-group">Text <SizeControls what="text" /> Code <SizeControls what="code" /></span>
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
        {article.kind === "snippet" && article.code && (
          <div className="snippet-main">
            <div className="snippet-bar">
              <span>{article.language || "code"} · {article.code.split("\n").length} lines</span>
              <span className="bar-right">
                <SizeControls what="code" />
                <CopyButton text={article.code} label="Copy code" />
              </span>
            </div>
            <pre><code className="hl" dangerouslySetInnerHTML={{ __html: highlightCode(article.code, article.language) }} /></pre>
          </div>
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
