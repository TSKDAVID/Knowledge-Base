"use client";
import { useEffect, useRef } from "react";

export default function ProseView({ html }: { html: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    root.querySelectorAll("pre").forEach((pre) => {
      if (pre.parentElement?.classList.contains("code-wrap")) return;
      const lang = pre.querySelector("code")?.className.match(/language-(\w+)/)?.[1] ?? "";
      const wrap = document.createElement("div");
      wrap.className = "code-wrap";
      const bar = document.createElement("div");
      bar.className = "code-bar";
      const label = document.createElement("span");
      label.textContent = lang && lang !== "text" ? lang : "code";
      const btn = document.createElement("button");
      btn.type = "button"; btn.textContent = "Copy";
      btn.onclick = async () => {
        await navigator.clipboard.writeText(pre.textContent ?? "");
        btn.textContent = "Copied"; setTimeout(() => (btn.textContent = "Copy"), 1500);
      };
      bar.append(label, btn);
      pre.replaceWith(wrap);
      wrap.append(bar, pre);
    });
  }, [html]);
  const setAll = (open: boolean) => ref.current?.querySelectorAll("details").forEach((d) => (d.open = open));
  const hasScenarios = html.includes("<details");
  return (
    <>
      {hasScenarios && (
        <div className="scenario-tools">
          <button type="button" onClick={() => setAll(true)}>Expand all scenarios</button>
          <button type="button" onClick={() => setAll(false)}>Collapse all</button>
        </div>
      )}
      <div ref={ref} className="prose" dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}
