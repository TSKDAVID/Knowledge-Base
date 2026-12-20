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

const ALIASES: Record<string, string> = {
  html: "markup", xml: "markup", svg: "markup", js: "javascript", jsx: "javascript", ts: "typescript", tsx: "typescript",
  sh: "bash", shell: "bash", zsh: "bash", ps1: "powershell", py: "python", rb: "ruby", gql: "graphql", scss: "css",
};

export function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Returns highlighted HTML (safe: all code is escaped by Prism). Falls back to escaped plain text. */
export function highlightCode(code: string, lang?: string): string {
  const key = ALIASES[(lang || "").toLowerCase()] ?? (lang || "").toLowerCase();
  const grammar = Prism.languages[key];
  if (!grammar) return escapeHtml(code);
  try {
    return Prism.highlight(code, grammar, key);
  } catch {
    return escapeHtml(code);
  }
}
