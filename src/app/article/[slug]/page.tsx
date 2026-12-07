import Link from "next/link";
import { notFound } from "next/navigation";
import { getArticleBySlug } from "@/lib/db";
import ProseView from "@/components/ProseView";
import { withHeadingIds } from "@/lib/articles";
import DeleteButton from "@/components/DeleteButton";

export const dynamic = "force-dynamic";

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const a = await getArticleBySlug((await params).slug);
  if (!a) notFound();
  const { html, toc } = withHeadingIds(a.html);
  return (
    <div className="container narrow">
      <Link href="/" className="back">← Back to search</Link>
      <article>
        <header className="article-head">
          {a.category && <span className="pill cat">{a.category}</span>}
          <h1>{a.title}</h1>
          {a.summary && <p className="lede">{a.summary}</p>}
          {(a.admin_path || a.requires || a.access_level || a.access_notes) && (
            <dl className="facts">
              {a.admin_path && <><dt>Where in the admin</dt><dd>{a.admin_path.split(">").map((x, i) => <span key={i}>{i > 0 && " › "}<kbd>{x.trim()}</kbd></span>)}</dd></>}
              {a.access_level && <><dt>Access needed</dt><dd><strong>{a.access_level}</strong></dd></>}
              {a.access_notes && <><dt>Permissions</dt><dd>{a.access_notes}</dd></>}
              {a.requires && <><dt>Requires</dt><dd>{a.requires}</dd></>}
            </dl>
          )}
          <div className="meta">
            Updated {new Date(a.updated_at + "Z").toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}
            {a.tags.map((t) => <span key={t} className="pill">{t}</span>)}
          </div>
          <div className="actions">
            <Link href={`/edit/${a.slug}`} className="btn">Edit</Link>
            <DeleteButton id={a.id} />
          </div>
        </header>
        {toc.length >= 3 && (
          <nav className="toc"><strong>On this page</strong>
            {toc.map((t) => <a key={t.id} href={`#${t.id}`} className={t.level === 3 ? "sub" : ""}>{t.text}</a>)}
          </nav>
        )}
        <ProseView html={html} />
      </article>
    </div>
  );
}
