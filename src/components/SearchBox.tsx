"use client";
import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { customCategories, listArticles, prefetchArticle, readCachedList, type Article } from "@/lib/storage";
import { searchArticles, warmSearchIndex } from "@/lib/search";
import { useMode } from "./ModeProvider";
import CopyButton from "./CopyButton";
import { highlightCode } from "@/lib/highlight";

const PLACEHOLDER = {
  client: "e.g. Client wants a size chart on product pages",
  guides: "e.g. Fix 'Liquid error: undefined method' on collection page",
  snippets: "e.g. fetch cart json, debounce, metafield loop…",
  all: "Search everything: client playbooks, dev guides and snippets",
};

function preview(code: string, lines = 6) {
  const all = code.replace(/\s+$/, "").split("\n");
  return { text: all.slice(0, lines).join("\n"), more: Math.max(0, all.length - lines) };
}

export default function SearchBox() {
  const { mode, sub } = useMode();
  const [all, setAll] = useState<Article[]>(() => readCachedList() ?? []);
  const [loading, setLoading] = useState(() => !readCachedList());
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState(""); // category (guides) or language (snippets)
  const dq = useDeferredValue(q);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let mounted = true;
    warmSearchIndex(all);
    const sig = (l: Article[]) => l.map((a) => `${a.id}:${a.updated_at}`).join("|");
    listArticles()
      .then((arts) => {
        if (!mounted) return;
        setAll((cur) => (sig(cur) === sig(arts) ? cur : arts));
        warmSearchIndex(arts);
      })
      .catch((err) => mounted && setError((err as { message?: string })?.message || "Could not load articles"))
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
  }, []);

  // Press "/" anywhere to jump to search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(el.tagName) && !el.isContentEditable) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const tab: "client" | "guides" | "snippets" | "all" = mode === "dev" ? sub : mode;
  useEffect(() => setFilter(""), [tab]);

  const counts = useMemo(
    () => ({
      guides: all.filter((a) => a.section === "dev" && a.kind === "guide").length,
      snippets: all.filter((a) => a.section === "dev" && a.kind === "snippet").length,
    }),
    [all],
  );

  const pool = useMemo(
    () =>
      all.filter((a) =>
        tab === "all" ? true : tab === "client" ? a.section === "client" : a.section === "dev" && a.kind === (tab === "snippets" ? "snippet" : "guide"),
      ),
    [all, tab],
  );

  const filters = useMemo(() => {
    if (tab === "all") return ["Client Work", "Dev guides", "Snippets"];
    if (tab === "snippets") return [...new Set(pool.map((a) => a.language).filter(Boolean))].sort();
    return customCategories(all, tab === "client" ? "client" : "dev");
  }, [all, pool, tab]);

  const hasQuery = dq.trim().length > 0;
  const list = useMemo(() => {
    const kindOf = (a: Article) => (a.section === "client" ? "Client Work" : a.kind === "snippet" ? "Snippets" : "Dev guides");
    const base = filter
      ? pool.filter((a) => (tab === "all" ? kindOf(a) === filter : tab === "snippets" ? a.language === filter : a.category === filter))
      : pool;
    return searchArticles(dq, base, { limit: hasQuery ? 30 : 12 });
  }, [dq, filter, pool, hasQuery, tab]);

  const terms = useMemo(() => dq.toLowerCase().split(/\s+/).filter((w) => w.length > 0), [dq]);
  const label = (s: number) =>
    s >= 0.7 ? ["Strong match", "strong"] : s >= 0.4 ? ["Likely relevant", "likely"] : ["Loosely related", "weak"];
  const noun = tab === "snippets" ? "snippets" : "articles";
  const newHref = `/new?section=${mode === "dev" ? "dev" : "client"}&kind=${tab === "snippets" ? "snippet" : "guide"}`;

  return (
    <>
      {mode === "dev" && <SubTabs counts={counts} />}
      <form onSubmit={(e) => e.preventDefault()} className="searchbar">
        <input
          ref={inputRef}
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={PLACEHOLDER[tab]}
          aria-label="Search"
        />
        {filters.length > 0 && (
          <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label={tab === "snippets" ? "Language" : "Category"}>
            <option value="">{tab === "snippets" ? "All languages" : tab === "all" ? "Everything" : "All categories"}</option>
            {filters.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        )}
        <button className="btn primary" type="submit">Search</button>
      </form>
      <p className="kbd-hint">Press <kbd>/</kbd> to search from anywhere</p>
      {error && (
        <div className="error">
          {error}
          {/column .* does not exist/i.test(error) && " — run the new section 6 of supabase/schema.sql in the Supabase SQL editor."}
        </div>
      )}
      <h2 className="section-title">
        {loading
          ? `Loading ${noun}…`
          : hasQuery
            ? list.length
              ? `Results for “${dq.trim()}”`
              : `Nothing found for “${dq.trim()}”`
            : filter
              ? `${filter} ${noun}`
              : "Recently updated"}
      </h2>
      {!loading && list.length === 0 && (
        <p className="empty">
          {hasQuery ? `No ${noun} match yet. ` : `No ${noun} here yet. `}
          <Link href={newHref}>{hasQuery ? "Write it up" : "Create the first one"}</Link>
          {hasQuery ? " for next time." : "."}
        </p>
      )}
      <ul className="results">
        {list.map((h) => {
          const [text, cls] = label(h.score);
          const href = `/article?slug=${encodeURIComponent(h.slug)}`;
          const isSnippet = h.kind === "snippet";
          const pv = isSnippet ? preview(h.code) : null;
          return (
            <li key={h.slug}>
              <div className={`result ${isSnippet ? "is-snippet" : h.section === "dev" ? "is-guide" : ""}`}>
                <Link
                  href={href}
                  className="result-link"
                  onMouseEnter={() => prefetchArticle(h.slug)}
                  onFocus={() => prefetchArticle(h.slug)}
                  onTouchStart={() => prefetchArticle(h.slug)}
                >
                  <div className="result-top">
                    <h3>
                      {isSnippet && <span className="type-chip snippet">{h.language || "code"}</span>}
                      {!isSnippet && h.section === "dev" && <span className="type-chip guide">Guide</span>}
                      {tab === "all" && h.section === "client" && <span className="type-chip client">Client</span>}
                      <span className="result-title">{markTerms(h.title, terms)}</span>
                    </h3>
                    {hasQuery && <span className={`match ${cls}`}>{text}</span>}
                  </div>
                  {h.snippet && <p>{h.snippet}</p>}
                  {pv && pv.text && (
                    <pre className="code-preview">
                      <code className="hl" dangerouslySetInnerHTML={{ __html: highlightCode(pv.text, h.language) }} />
                      {pv.more > 0 && <span className="more">{`\n… +${pv.more} more line${pv.more > 1 ? "s" : ""}`}</span>}
                    </pre>
                  )}
                  <div className="meta">
                    {!isSnippet && h.category && <span className="pill cat">{h.category}</span>}
                    {h.tags.map((t) => (
                      <span key={t} className="pill">{t}</span>
                    ))}
                  </div>
                </Link>
                {isSnippet && h.code && <CopyButton text={h.code} className="result-copy" />}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function SubTabs({ counts }: { counts: { guides: number; snippets: number } }) {
  const { sub, setSub } = useMode();
  return (
    <div className="subtabs" role="tablist" aria-label="Developer sections">
      <button type="button" role="tab" aria-selected={sub === "guides"} className={`subtab guides ${sub === "guides" ? "on" : ""}`} onClick={() => setSub("guides")}>
        🛠 Guides &amp; fixes <span className="count">{counts.guides}</span>
      </button>
      <button type="button" role="tab" aria-selected={sub === "snippets"} className={`subtab snippets ${sub === "snippets" ? "on" : ""}`} onClick={() => setSub("snippets")}>
        {"</>"} Code snippets <span className="count">{counts.snippets}</span>
      </button>
    </div>
  );
}

/** Wraps the parts of a title that match what was typed, so the right guide jumps out. */
function markTerms(title: string, terms: string[]) {
  const useful = terms.filter((t) => t.length > 0).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!useful.length) return title;
  const parts = title.split(new RegExp(`(${useful.join("|")})`, "ig"));
  const set = new Set(terms);
  return parts.map((p, i) => (set.has(p.toLowerCase()) ? <mark key={i}>{p}</mark> : p));
}