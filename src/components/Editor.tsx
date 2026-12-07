"use client";
import { useEditor, EditorContent, type Editor as TipTap } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Underline from "@tiptap/extension-underline";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import { Table } from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Placeholder from "@tiptap/extension-placeholder";
import { TextStyle } from "@tiptap/extension-text-style";
import { Color } from "@tiptap/extension-color";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

type Initial = { id: number; title: string; summary: string; category: string; tags: string[]; html: string };

const TEMPLATE = `<h2>Situation</h2><p>When does this come up? What does the customer or client say?</p>
<h2>Questions to ask</h2><ul><li><p>…</p></li></ul>
<h2>Steps to resolve</h2><ol><li><p>…</p></li></ol>
<h2>Notes & gotchas</h2><blockquote><p>Anything that tripped you up.</p></blockquote>`;

function Btn({ on, active, title, children, disabled }: { on: () => void; active?: boolean; title: string; children: React.ReactNode; disabled?: boolean }) {
  return <button type="button" title={title} disabled={disabled} className={`tb ${active ? "active" : ""}`} onMouseDown={(e) => e.preventDefault()} onClick={on}>{children}</button>;
}

function Toolbar({ ed, upload }: { ed: TipTap; upload: () => void }) {
  const c = () => ed.chain().focus();
  const setLink = () => {
    const prev = ed.getAttributes("link").href as string | undefined;
    const url = window.prompt("Link URL (leave empty to remove)", prev ?? "https://");
    if (url === null) return;
    if (url === "") c().extendMarkRange("link").unsetLink().run();
    else c().extendMarkRange("link").setLink({ href: url }).run();
  };
  const head = ed.isActive("heading", { level: 1 }) ? "1" : ed.isActive("heading", { level: 2 }) ? "2" : ed.isActive("heading", { level: 3 }) ? "3" : "0";
  return (
    <div className="toolbar">
      <select value={head} onChange={(e) => { const v = Number(e.target.value); v ? c().setHeading({ level: v as 1 | 2 | 3 }).run() : c().setParagraph().run(); }}>
        <option value="0">Paragraph</option><option value="1">Heading 1</option><option value="2">Heading 2</option><option value="3">Heading 3</option>
      </select>
      <span className="sep" />
      <Btn title="Bold" active={ed.isActive("bold")} on={() => c().toggleBold().run()}><b>B</b></Btn>
      <Btn title="Italic" active={ed.isActive("italic")} on={() => c().toggleItalic().run()}><i>I</i></Btn>
      <Btn title="Underline" active={ed.isActive("underline")} on={() => c().toggleUnderline().run()}><u>U</u></Btn>
      <Btn title="Strikethrough" active={ed.isActive("strike")} on={() => c().toggleStrike().run()}><s>S</s></Btn>
      <Btn title="Highlight" active={ed.isActive("highlight")} on={() => c().toggleHighlight().run()}>▮</Btn>
      <Btn title="Inline code" active={ed.isActive("code")} on={() => c().toggleCode().run()}>{"</>"}</Btn>
      <input type="color" title="Text color" className="color" onInput={(e) => c().setColor((e.target as HTMLInputElement).value).run()} />
      <Btn title="Clear color" on={() => c().unsetColor().run()}>∅</Btn>
      <span className="sep" />
      <Btn title="Bulleted list" active={ed.isActive("bulletList")} on={() => c().toggleBulletList().run()}>• List</Btn>
      <Btn title="Numbered list" active={ed.isActive("orderedList")} on={() => c().toggleOrderedList().run()}>1. List</Btn>
      <Btn title="Checklist" active={ed.isActive("taskList")} on={() => c().toggleTaskList().run()}>☑ Tasks</Btn>
      <Btn title="Callout / note" active={ed.isActive("blockquote")} on={() => c().toggleBlockquote().run()}>❝ Note</Btn>
      <Btn title="Code block" active={ed.isActive("codeBlock")} on={() => c().toggleCodeBlock().run()}>{"{ }"}</Btn>
      <Btn title="Divider" on={() => c().setHorizontalRule().run()}>—</Btn>
      <span className="sep" />
      <Btn title="Align left" active={ed.isActive({ textAlign: "left" })} on={() => c().setTextAlign("left").run()}>⇤</Btn>
      <Btn title="Align center" active={ed.isActive({ textAlign: "center" })} on={() => c().setTextAlign("center").run()}>↔</Btn>
      <span className="sep" />
      <Btn title="Link" active={ed.isActive("link")} on={setLink}>🔗 Link</Btn>
      <Btn title="Image" on={upload}>🖼 Image</Btn>
      <Btn title="Table" on={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>▦ Table</Btn>
      {ed.isActive("table") && (<>
        <Btn title="Add row" on={() => c().addRowAfter().run()}>+Row</Btn>
        <Btn title="Add column" on={() => c().addColumnAfter().run()}>+Col</Btn>
        <Btn title="Delete row" on={() => c().deleteRow().run()}>−Row</Btn>
        <Btn title="Delete column" on={() => c().deleteColumn().run()}>−Col</Btn>
        <Btn title="Delete table" on={() => c().deleteTable().run()}>✕Table</Btn>
      </>)}
      <span className="sep" />
      <Btn title="Undo" disabled={!ed.can().undo()} on={() => c().undo().run()}>↶</Btn>
      <Btn title="Redo" disabled={!ed.can().redo()} on={() => c().redo().run()}>↷</Btn>
    </div>
  );
}

export default function Editor({ article, categories }: { article?: Initial; categories: string[] }) {
  const router = useRouter();
  const [title, setTitle] = useState(article?.title ?? "");
  const [summary, setSummary] = useState(article?.summary ?? "");
  const [category, setCategory] = useState(article?.category ?? "");
  const [tags, setTags] = useState((article?.tags ?? []).join(", "));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const ed = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: false, underline: false }),
      Underline, Highlight, TextStyle, Color,
      Link.configure({ openOnClick: false, autolink: true }),
      Image,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Table.configure({ resizable: false }), TableRow, TableHeader, TableCell,
      TaskList, TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder: "Write the steps. Paste or drop screenshots straight in." }),
    ],
    content: article?.html ?? TEMPLATE,
    editorProps: {
      attributes: { class: "prose editor-area" },
      handlePaste: (_v, e) => {
        const f = Array.from(e.clipboardData?.files ?? []).find((x) => x.type.startsWith("image/"));
        if (f) { void uploadFile(f); return true; }
        return false;
      },
      handleDrop: (_v, e) => {
        const f = Array.from(e.dataTransfer?.files ?? []).find((x) => x.type.startsWith("image/"));
        if (f) { e.preventDefault(); void uploadFile(f); return true; }
        return false;
      },
    },
  });

  async function uploadFile(f: File) {
    const fd = new FormData(); fd.append("file", f);
    const r = await fetch("/api/upload", { method: "POST", body: fd });
    const j = await r.json();
    if (j.url) ed?.chain().focus().setImage({ src: j.url, alt: f.name }).run();
    else setError(j.error || "Upload failed");
  }

  async function save() {
    if (!ed) return;
    if (!title.trim()) { setError("Please add a title."); return; }
    setSaving(true); setError("");
    const body = { title, summary, category, tags: tags.split(",").map((t) => t.trim()).filter(Boolean), html: ed.getHTML() };
    const r = await fetch(article ? `/api/articles/${article.id}` : "/api/articles", {
      method: article ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const j = await r.json();
    setSaving(false);
    if (!r.ok) { setError(j.error || "Save failed"); return; }
    router.push(`/article/${j.slug}`); router.refresh();
  }

  return (
    <div className="container narrow">
      <div className="editor-head">
        <h1 className="page-title">{article ? "Edit article" : "New article"}</h1>
        <div className="actions">
          <button className="btn" onClick={() => router.back()}>Cancel</button>
          <button className="btn primary" onClick={save} disabled={saving}>{saving ? "Saving & indexing…" : "Save article"}</button>
        </div>
      </div>
      {error && <div className="error">{error}</div>}
      <input className="title-input" placeholder="Title, e.g. How to change a button's color" value={title} onChange={(e) => setTitle(e.target.value)} />
      <textarea className="summary-input" rows={2} placeholder="One or two sentences: when should someone use this article? (improves search)" value={summary} onChange={(e) => setSummary(e.target.value)} />
      <div className="fields">
        <label>Category<input list="cats" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Frontend" />
          <datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist></label>
        <label>Tags (comma separated)<input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="css, button, styling" /></label>
      </div>
      {ed && <Toolbar ed={ed} upload={() => fileRef.current?.click()} />}
      <EditorContent editor={ed} />
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadFile(f); e.target.value = ""; }} />
    </div>
  );
}
