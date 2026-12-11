"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SHOPIFY_CATEGORIES, listArticles, listCategories, type Article } from "@/lib/storage";
import { searchArticles } from "@/lib/search";

export default function SearchBox() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<string[]>(SHOPIFY_CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");

  useEffect(() => {
    let mounted = true;
    Promise.all([listArticles(1000), listCategories()])
      .then(([arts, cats]) => {
        if (!mounted) return;
        setArticles(arts);
        setCategories(cats);
      })
      .catch((err) => {
        if (mounted) setError(err instanceof Error ? err.message : "Could not load articles");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const hasQuery = q.trim().length > 0;
  const list = useMemo(() => {
    return searchArticles(q, articles, { category: category || undefined, limit: hasQuery ? 30 : 12 });
  }, [q, category, articles, hasQuery]);

  const label = (s: number) =>
    s >= 0.7 ? ["Strong match", "strong"] : s >= 0.4 ? ["Likely relevant", "likely"] : ["Loosely related", "weak"];

  return (
    <>
      <form onSubmit={(e) => e.preventDefault()} className="searchbar">
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="e.g. Client wants a size chart on product pages"
        />
        {categories.length > 0 && (
          <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        )}
        <button className="btn primary" type="submit">Search</button>
      </form>
      {error && <div className="error">{error}</div>}
      <h2 className="section-title">
        {loading
          ? "Loading articles…"
          : hasQuery
            ? list.length
              ? `Results for “${q.trim()}”`
              : `Nothing found for “${q.trim()}”`
            : category
              ? `Articles in ${category}`
              : "Recently updated"}
      </h2>
      {!loading && hasQuery && list.length === 0 && (
        <p className="empty">
          No articles yet that match. Once you solve this, <Link href="/new">write it up</Link> for next time.
        </p>
      )}
      {!loading && !hasQuery && list.length === 0 && (
        <p className="empty">
          No articles yet. <Link href="/new">Create the first one</Link>.
        </p>
      )}
      <ul className="results">
        {list.map((h) => {
          const [text, cls] = label(h.score);
          return (
            <li key={h.slug}>
              <Link href={`/article?slug=${encodeURIComponent(h.slug)}`} className="result">
                <div className="result-top">
                  <h3>{h.title}</h3>
                  {hasQuery && <span className={`match ${cls}`}>{text}</span>}
                </div>
                {h.snippet && <p>{h.snippet}</p>}
                <div className="meta">
                  {h.category && <span className="pill cat">{h.category}</span>}
                  {h.tags.map((t) => (
                    <span key={t} className="pill">{t}</span>
                  ))}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
