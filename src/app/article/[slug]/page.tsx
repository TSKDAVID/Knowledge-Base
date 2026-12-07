import Link from "next/link";
import { notFound } from "next/navigation";
import { getArticleBySlug } from "@/lib/db";
import DeleteButton from "@/components/DeleteButton";

export const dynamic = "force-dynamic";

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const a = getArticleBySlug((await params).slug);
  if (!a) notFound();
  return (
    <div className="container narrow">
      <Link href="/" className="back">← Back to search</Link>
      <article>
        <header className="article-head">
          {a.category && <span className="pill cat">{a.category}</span>}
          <h1>{a.title}</h1>
          {a.summary && <p className="lede">{a.summary}</p>}
          <div className="meta">
            Updated {new Date(a.updated_at + "Z").toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}
            {a.tags.map((t) => <span key={t} className="pill">{t}</span>)}
          </div>
          <div className="actions">
            <Link href={`/edit/${a.slug}`} className="btn">Edit</Link>
            <DeleteButton id={a.id} />
          </div>
        </header>
        <div className="prose" dangerouslySetInnerHTML={{ __html: a.html }} />
      </article>
    </div>
  );
}
