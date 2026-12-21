// VS Code style syntax highlighting (Prism tokens, colored via CSS in globals.css).
import Prism from "prismjs/components/prism-core";
import "prismjs/components/prism-markup";
import "prismjs/components/prism-markup-templating";
import "prismjs/components/prism-clike";
import "prismjs/components/prism-css";
import "prismjs/components/prism-javascript";
import "prismjs/components/prism-typescript";
import "prismjs/components/prism-json";
import "prismjs/components/prism-liquid";
import "prismjs/components/prism-graphql";
import "prismjs/components/prism-bash";
import "prismjs/components/prism-powershell";
import "prismjs/components/prism-python";
import "prismjs/components/prism-sql";
import "prismjs/components/prism-php";
import "prismjs/components/prism-ruby";

export { Prism };

/** Languages offered in dropdowns, most used in Shopify development first. */
export const LANG_OPTIONS = [
  "liquid", "javascript", "json", "css", "html", "graphql", "bash", "typescript", "python", "ruby", "php", "sql", "powershell", "text",
];

const ALIASES: Record<string, string> = {
  html: "markup", xml: "markup", svg: "markup", js: "javascript", jsx: "javascript", ts: "typescript", tsx: "typescript",
  sh: "bash", shell: "bash", zsh: "bash", ps1: "powershell", py: "python", rb: "ruby", gql: "graphql", scss: "css",
};

const DEFAULT_KEY = "kc-default-lang";
export function getDefaultLang(): string {
  try {
    return localStorage.getItem(DEFAULT_KEY) || "liquid";
  } catch {
    return "liquid";
  }
}
export function setDefaultLang(l: string) {
  try {
    localStorage.setItem(DEFAULT_KEY, l);
  } catch {}
}

/** Best guess of the language from the code itself (used when a block has no language chosen). */
export function guessLang(code: string): string | null {
  const c = code.trim();
  if (!c) return null;
  if (/\{%-?|\{\{-?/.test(c)) return "liquid";
  if (/^(npm|npx|yarn|pnpm|shopify|git|cd|ls|mkdir|curl|brew|sudo|node)\b/m.test(c) || /^\$ /m.test(c)) return "bash";
  if (/^\s*(query|mutation|subscription)\b[\s\S]*\{/.test(c)) return "graphql";
  if (/^[[{]/.test(c)) {
    try {
      JSON.parse(c);
      return "json";
    } catch {}
  }
  if (/^\s*</.test(c)) return "html";
  if (/\b(function|const|let|var|=>|document\.|window\.|console\.|await|async)\b/.test(c)) return "javascript";
  if (/^[^{}\n]+\{[^}]*:[^}]*;?\s*\}/m.test(c) && /;|\}/.test(c)) return "css";
  if (/^\s*(def|class|import|from)\b.*:?\s*$/m.test(c) && /:\s*$/m.test(c)) return "python";
  if (/^\s*(select|insert|update|delete)\b/i.test(c)) return "sql";
  return null;
}

/** explicit language wins ("text" stays plain); otherwise guess from content, then fall back to the default language. */
export function resolveLang(explicit: string | null | undefined, code: string): string {
  const e = (explicit || "").toLowerCase();
  if (e && e !== "auto") return e;
  return guessLang(code) ?? getDefaultLang();
}

export function grammarFor(lang: string): { key: string; grammar: Prism.Grammar } | null {
  const key = ALIASES[lang.toLowerCase()] ?? lang.toLowerCase();
  const grammar = Prism.languages[key];
  return grammar ? { key, grammar } : null;
}

export function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Returns highlighted HTML (safe: all code is escaped by Prism). Falls back to escaped plain text. */
const hlCache = new Map<string, string>();
export function highlightCode(code: string, lang?: string): string {
  const k = `${lang || ""}\u0000${code}`;
  const hit = hlCache.get(k);
  if (hit !== undefined) return hit;
  const g = grammarFor(lang || "");
  let out: string;
  try {
    out = g ? Prism.highlight(code, g.grammar, g.key) : escapeHtml(code);
  } catch {
    out = escapeHtml(code);
  }
  if (hlCache.size > 400) hlCache.clear();
  hlCache.set(k, out);
  return out;
}
