"use client";
import CodeBlock from "@tiptap/extension-code-block";
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { LANG_OPTIONS, resolveLang } from "@/lib/highlight";

function CodeBlockView({ node, updateAttributes }: NodeViewProps) {
  const lang = (node.attrs.language as string | null) || "";
  const detected = resolveLang(null, node.textContent);
  return (
    <NodeViewWrapper className="code-node">
      <div className="code-node-bar" contentEditable={false}>
        <label>
          Language
          <select value={lang || "auto"} onChange={(e) => updateAttributes({ language: e.target.value === "auto" ? null : e.target.value })}>
            <option value="auto">auto-detect ({detected})</option>
            {LANG_OPTIONS.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </label>
      </div>
      <pre style={node.attrs.fontSize ? { fontSize: node.attrs.fontSize as string } : undefined}>
        <NodeViewContent<"code"> as="code" />
      </pre>
    </NodeViewWrapper>
  );
}

/** Code block with a visible language picker on every block. */
export const CodeBlockWithLanguage = CodeBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(CodeBlockView);
  },
});
