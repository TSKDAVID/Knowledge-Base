"use client";
import Link from "next/link";
import { useState } from "react";

type Hit = { slug: string; title: string; summary: string; category: string; tags: string[]; updated_at: string; snippet: string; score: number };

export default function SearchBox({ categories, recent }: { categories: string[]; recent: Hit[] }) {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState("");

  async function run(e?: React.FormEvent) {
    e?.preventDefault();
    if (!q.trim()) { setHits(null); return; }
    setLoading(true);
    try {
      const r = await fetch(`/api/search?q=${encodeURIComponent(q)}&category=${encodeURIComponent(category)}`);
      setHits((await r.json()).hits);
      setSearched(q);
    } finally { setLoading(false); }
  }

  const label = (s: number) => (s >= 0.75 ? ["Strong match", "strong"] : s >= 0.55 ? ["Likely relevant", "likely"] : ["Loosely related", "weak"]);
  const list = hits ?? recent;

  return (
    <>
      <form onSubmit={run} className="searchbar">
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Client asked me to change the color of a button" />
        {categories.length > 0 && (
          <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        )}
        <button className="btn primary" disabled={loading}>{loading ? "Searching…" : "Search"}</button>
      </form>
      <h2 className="section-title">
        {hits ? (hits.length ? `Results for “${searched}”` : `Nothing found for “${searched}”`) : "Recently updated"}
      </h2>
      {hits && hits.length === 0 && <p className="empty">No articles yet that match. Once you solve this, <Link href="/new">write it up</Link> for next time.</p>}
      {!hits && recent.length === 0 && <p className="empty">No articles yet. <Link href="/new">Create the first one</Link>.</p>}
      <ul className="results">
        {list.map((h) => {
          const [text, cls] = label(h.score);
          return (
            <li key={h.slug}>
              <Link href={`/article/${h.slug}`} className="result">
                <div className="result-top">
                  <h3>{h.title}</h3>
                  {hits && <span className={`match ${cls}`}>{text}</span>}
                </div>
                {h.snippet && <p>{h.snippet}</p>}
                <div className="meta">
                  {h.category && <span className="pill cat">{h.category}</span>}
                  {h.tags.map((t) => <span key={t} className="pill">{t}</span>)}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
