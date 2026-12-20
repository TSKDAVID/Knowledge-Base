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
import { Callout, UILabel, Scenario, ScenarioSummary, FontSize, CodeHighlight, StepStart } from "./extensions";
import { CodeBlockWithLanguage } from "./CodeBlockNode";
import { LANG_OPTIONS, getDefaultLang, highlightCode, setDefaultLang } from "@/lib/highlight";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SNIPPET_LANGS, categoriesFor, fileToDataUrl, saveArticle, type Kind, type Section } from "@/lib/storage";

type Initial = { id: number; section: Section; kind: Kind; language: string; code: string; title: string; summary: string; category: string; admin_path: string; requires: string; access_level: string; access_notes: string; tags: string[]; html: string };

const ACCESS_LEVELS = [
  "No special access", "Staff account (limited permissions)", "Staff with full permissions", "Store owner only",
  "Collaborator access", "Shopify Partner / Dev Dashboard", "Shopify Plus / organization admin", "Third-party app access",
];
const TEMPLATE = `<h2>Client request</h2><p>What exactly did the client ask for? Paste their wording if useful.</p>
<h2>Questions to ask the client</h2><ul><li><p>Which store, theme and theme version?</p></li><li><p>Is there a staging or duplicate theme? Who approves changes?</p></li></ul>
<h2>Access needed</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>Collaborator or staff access with the right permissions</p></li><li data-type="taskItem" data-checked="false"><p>Backup: duplicate the live theme</p></li></ul>
<h2>Steps</h2><ol><li><p>In the store admin, go to <kbd>Online Store</kbd> › <kbd>Themes</kbd>.</p></li><li><p>…</p></li></ol>
<div data-callout="warning" class="callout callout-warning"><p>Never edit the live theme directly.</p></div>
<h2>Scenarios</h2><details class="scenario" open><summary>Scenario: if the theme is not Online Store 2.0</summary><p>Describe what is different in this case.</p></details>
<h2>QA checklist</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>Desktop and mobile</p></li><li data-type="taskItem" data-checked="false"><p>Theme editor still works</p></li></ul>
<h2>Handoff to client</h2><p>What to tell the client once it is done, and what they should not touch.</p>
<h2>Related</h2><ul><li><p>Links to docs or related articles</p></li></ul>`;

const DEV_TEMPLATE = `<h2>Problem</h2><p>What is broken or what needs to be set up? Include the exact error message if there is one.</p>
<h2>Cause</h2><p>Why it happens.</p>
<h2>Fix</h2><ol><li><p>…</p></li></ol>
<div data-callout="warning" class="callout callout-warning"><p>Watch out for…</p></div>
<h2>Verify</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>How to confirm it is fixed</p></li></ul>
<h2>Related</h2><ul><li><p>Links, docs, related guides</p></li></ul>`;
const SNIPPET_TEMPLATE = `<h2>When to use it</h2><p>Where this goes and what problem it solves.</p>
<h2>How it works</h2><p>A short explanation of the important lines.</p>
<h2>Variants</h2><p>Optional: extra versions of the code. Use a code block for each.</p>`;

function Btn({ on, active, title, children, disabled }: { on: () => void; active?: boolean; title: string; children: React.ReactNode; disabled?: boolean }) {
  return <button type="button" title={title} disabled={disabled} className={`tb ${active ? "active" : ""}`} onMouseDown={(e) => e.preventDefault()} onClick={on}>{children}</button>;
}

function Toolbar({ ed, upload }: { ed: TipTap; upload: () => void }) {
  const c = () => ed.chain().focus();
  const [defLang, setDefLang] = useState(getDefaultLang);

  // Code block that never destroys the current line: on a non-empty line it is inserted below it
  // (inside the step when you are in one); on an empty line or a selection it converts as usual.
  const insertCode = () => {
    if (ed.isActive("codeBlock")) {
      c().toggleCodeBlock().run();
      return;
    }
    const { $from, empty } = ed.state.selection;
    if (empty && $from.parent.type.name === "paragraph" && $from.parent.content.size > 0) {
      const after = $from.after();
      c().insertContentAt(after, { type: "codeBlock", attrs: { language: defLang } }).setTextSelection(after + 1).run();
      return;
    }
    c().toggleCodeBlock({ language: defLang }).run();
  };

  // Adds a new step / list item right after the current one, even if the current step contains code, images, etc.
  const nextItem = () => {
    const { $from } = ed.state.selection;
    for (let d = $from.depth; d > 0; d--) {
      if ($from.node(d).type.name === "listItem") {
        const pos = $from.after(d);
        c().insertContentAt(pos, { type: "listItem", content: [{ type: "paragraph" }] }).setTextSelection(pos + 2).run();
        return;
      }
    }
  };

  // Starting a numbered list continues the numbering of the previous steps in the same section.
  const startSteps = () => {
    if (ed.isActive("orderedList")) {
      c().toggleOrderedList().run();
      return;
    }
    const { doc, selection } = ed.state;
    let start = 1;
    for (let i = selection.$from.index(0) - 1; i >= 0; i--) {
      const n = doc.child(i);
      if (n.type.name === "heading") break;
      if (n.type.name === "orderedList") {
        start = ((n.attrs.start as number) || 1) + n.childCount;
        break;
      }
    }
    const chain = c().toggleOrderedList();
    if (start > 1) chain.updateAttributes("orderedList", { start });
    chain.run();
  };
  const setLink = () => {
    const prev = ed.getAttributes("link").href as string | undefined;
    const url = window.prompt("Link URL (leave empty to remove)", prev ?? "https://");
    if (url === null) return;
    if (url === "") c().extendMarkRange("link").unsetLink().run();
    else c().extendMarkRange("link").setLink({ href: url }).run();
  };
  const insertPath = () => {
    const v = window.prompt("Admin path, separated by > (e.g. Settings > Payments > Manage)");
    if (!v) return;
    const html = v.split(">").map((x) => x.trim()).filter(Boolean).map((x) => `<kbd>${x.replace(/</g, "&lt;")}</kbd>`).join(" › ");
    c().insertContent(html + " ").run();
  };
  const head = ed.isActive("heading", { level: 1 }) ? "1" : ed.isActive("heading", { level: 2 }) ? "2" : ed.isActive("heading", { level: 3 }) ? "3" : "0";
  return (
    <div className="toolbar" role="toolbar" aria-label="Article formatting">
      <div className="tb-group">
        <span className="tb-label">Style</span>
        <select
          value={head}
          aria-label="Paragraph style"
          onChange={(e) => {
            const v = Number(e.target.value);
            v ? c().setHeading({ level: v as 1 | 2 | 3 }).run() : c().setParagraph().run();
          }}
        >
          <option value="0">Body text</option>
          <option value="1">Title (H1)</option>
          <option value="2">Section (H2)</option>
          <option value="3">Subsection (H3)</option>
        </select>
        <Btn title="Bold" active={ed.isActive("bold")} on={() => c().toggleBold().run()}><b>B</b></Btn>
        <Btn title="Italic" active={ed.isActive("italic")} on={() => c().toggleItalic().run()}><i>I</i></Btn>
        <Btn title="Underline" active={ed.isActive("underline")} on={() => c().toggleUnderline().run()}><u>U</u></Btn>
        <Btn title="Strikethrough" active={ed.isActive("strike")} on={() => c().toggleStrike().run()}><s>S</s></Btn>
        <Btn title="Highlight important text" active={ed.isActive("highlight")} on={() => c().toggleHighlight().run()}>Highlight</Btn>
        <Btn title="Inline code (file names, Liquid tags)" active={ed.isActive("code")} on={() => c().toggleCode().run()}>{"Code"}</Btn>
        <select
          title="Font size. In text it stays until you press Enter; inside a code block it sizes the whole block."
          aria-label="Font size"
          value={((ed.isActive("codeBlock") ? ed.getAttributes("codeBlock").fontSize : ed.getAttributes("textStyle").fontSize) as string) || ""}
          onChange={(e) => {
            const v = e.target.value;
            const chain = c() as unknown as { setFontSize: (s: string) => { run: () => void }; unsetFontSize: () => { run: () => void } };
            if (v) chain.setFontSize(v).run();
            else chain.unsetFontSize().run();
          }}
        >
          <option value="">Size</option>
          {["14px", "16px", "18px", "20px", "24px", "28px", "32px", "40px"].map((z) => <option key={z} value={z}>{z.replace("px", "")}</option>)}
        </select>
        <input type="color" title="Text color" className="color" onInput={(e) => c().setColor((e.target as HTMLInputElement).value).run()} />
        <Btn title="Clear text color" on={() => c().unsetColor().run()}>Clear</Btn>
      </div>

      <div className="tb-group">
        <span className="tb-label">Lists</span>
        <Btn title="Bulleted list" active={ed.isActive("bulletList")} on={() => c().toggleBulletList().run()}>• Bullets</Btn>
        <Btn title="Numbered steps. If steps already exist above in this section, numbering continues from them." active={ed.isActive("orderedList")} on={startSteps}>1. Steps</Btn>
        {ed.isActive("listItem") && (
          <Btn title="Add the next step / item right after the current one (after its code block, image, etc.)" on={nextItem}>＋ Next step</Btn>
        )}
        {ed.isActive("orderedList") && (
          <label className="tb-select" title="Number this list starts at">
            Start at
            <input
              type="number"
              min={1}
              className="start-input"
              value={(ed.getAttributes("orderedList").start as number) ?? 1}
              onChange={(e) => c().updateAttributes("orderedList", { start: Math.max(1, Number(e.target.value) || 1) }).run()}
            />
          </label>
        )}
        <Btn title="Checklist" active={ed.isActive("taskList")} on={() => c().toggleTaskList().run()}>☑ Checklist</Btn>
        <Btn title="Quote / client wording" active={ed.isActive("blockquote")} on={() => c().toggleBlockquote().run()}>Quote</Btn>
        <Btn title="Code block (uses your default language). On a line with text, it is added below instead of turning the line into code, so it works inside steps." active={ed.isActive("codeBlock")} on={insertCode}>Code block</Btn>
      </div>

      <div className="tb-group">
        <span className="tb-label">Code</span>
        <label className="tb-select" title="Language used for every new code block">
          Default language
          <select
            value={defLang}
            onChange={(e) => {
              setDefLang(e.target.value);
              setDefaultLang(e.target.value);
              ed.view.dispatch(ed.state.tr.setMeta("rehl", true));
            }}
          >
            {LANG_OPTIONS.map((l) => <option key={l}>{l}</option>)}
          </select>
        </label>
        {ed.isActive("codeBlock") && (
          <label className="tb-select" title="Language of the code block you are in">
            This block
            <select
              value={(ed.getAttributes("codeBlock").language as string) || "auto"}
              onChange={(e) => c().updateAttributes("codeBlock", { language: e.target.value === "auto" ? null : e.target.value }).run()}
            >
              <option value="auto">auto-detect</option>
              {LANG_OPTIONS.map((l) => <option key={l}>{l}</option>)}
            </select>
          </label>
        )}
      </div>

      <div className="tb-group">
        <span className="tb-label">Callouts</span>
        <Btn title="Tip — helpful shortcut" active={ed.isActive("callout", { type: "tip" })} on={() => c().toggleCallout("tip").run()}>Tip</Btn>
        <Btn title="Info — extra context" active={ed.isActive("callout", { type: "info" })} on={() => c().toggleCallout("info").run()}>Info</Btn>
        <Btn title="Warning — be careful" active={ed.isActive("callout", { type: "warning" })} on={() => c().toggleCallout("warning").run()}>Warning</Btn>
        <Btn title="Danger — do not do this" active={ed.isActive("callout", { type: "danger" })} on={() => c().toggleCallout("danger").run()}>Danger</Btn>
        <Btn title="Collapsible scenario (if / else cases)" on={() => c().insertContent({ type: "scenario", content: [{ type: "scenarioSummary", content: [{ type: "text", text: "Scenario: describe the situation" }] }, { type: "paragraph" }] }).run()}>Scenario</Btn>
      </div>

      <div className="tb-group">
        <span className="tb-label">Shopify</span>
        <Btn title="Mark selection as a button/menu name (e.g. Save)" active={ed.isActive("uiLabel")} on={() => (c() as unknown as { toggleUILabel: () => { run: () => void } }).toggleUILabel().run()}>UI label</Btn>
        <Btn title="Insert an admin path like Settings › Payments" on={insertPath}>Admin path</Btn>
        <Btn title="Divider" on={() => c().setHorizontalRule().run()}>Divider</Btn>
        <Btn title="Link" active={ed.isActive("link")} on={setLink}>Link</Btn>
        <Btn title="Image" on={upload}>Image</Btn>
        <Btn title="Table" on={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>Table</Btn>
        {ed.isActive("table") && (<>
          <Btn title="Add row" on={() => c().addRowAfter().run()}>+Row</Btn>
          <Btn title="Add column" on={() => c().addColumnAfter().run()}>+Col</Btn>
          <Btn title="Delete row" on={() => c().deleteRow().run()}>−Row</Btn>
          <Btn title="Delete column" on={() => c().deleteColumn().run()}>−Col</Btn>
          <Btn title="Delete table" on={() => c().deleteTable().run()}>✕Table</Btn>
        </>)}
        <Btn title="Undo" disabled={!ed.can().undo()} on={() => c().undo().run()}>Undo</Btn>
        <Btn title="Redo" disabled={!ed.can().redo()} on={() => c().redo().run()}>Redo</Btn>
      </div>
    </div>
  );
}

export default function Editor({
  article,
  categories,
  section: sectionProp = "client",
  kind: kindProp = "guide",
}: {
  article?: Initial;
  categories: string[];
  section?: Section;
  kind?: Kind;
}) {
  const router = useRouter();
  const [section, setSection] = useState<Section>(article?.section ?? sectionProp);
  const [kind, setKind] = useState<Kind>(article?.kind ?? kindProp);
  const initialSection: Section = article?.section ?? sectionProp;
  const isDev = section === "dev";
  const isSnippet = kind === "snippet";
  const [language, setLanguage] = useState(article?.language || getDefaultLang());
  const [code, setCode] = useState(article?.code ?? "");
  const [dirty, setDirty] = useState(false);
  const [title, setTitle] = useState(article?.title ?? "");
  const [summary, setSummary] = useState(article?.summary ?? "");
  const [category, setCategory] = useState(article?.category ?? "");
  const [adminPath, setAdminPath] = useState(article?.admin_path ?? "");
  const [accessLevel, setAccessLevel] = useState(article?.access_level ?? "");
  const [accessNotes, setAccessNotes] = useState(article?.access_notes ?? "");
  const [requires, setRequires] = useState(article?.requires ?? "");
  const [tags, setTags] = useState((article?.tags ?? []).join(", "));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const ed = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: false, underline: false, codeBlock: false }),
      CodeBlockWithLanguage,
      Callout, UILabel, Scenario, ScenarioSummary, FontSize, CodeHighlight, StepStart, Underline, Highlight, TextStyle, Color,
      Link.configure({ openOnClick: false, autolink: true }),
      Image,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Table.configure({ resizable: false }), TableRow, TableHeader, TableCell,
      TaskList, TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder: "Write the steps. Paste or drop screenshots straight in." }),
    ],
    content: article?.html ?? (isSnippet ? SNIPPET_TEMPLATE : isDev ? DEV_TEMPLATE : TEMPLATE),
    onUpdate: () => setDirty(true),
    editorProps: {
      attributes: { class: "prose editor-area" },
      handleDOMEvents: { click: (_v, e) => { if ((e.target as HTMLElement).closest("summary")) e.preventDefault(); return false; } },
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
    try {
      const url = await fileToDataUrl(f);
      ed?.chain().focus().setImage({ src: url, alt: f.name }).run();
    } catch {
      setError("Could not read image file.");
    }
  }

  async function save() {
    if (!ed) return;
    if (!title.trim()) { setError("Please add a title."); return; }
    if (isSnippet && !code.trim()) { setError("Paste the main code first, that is what the Copy button copies."); return; }
    setSaving(true); setError("");
    try {
      const saved = await saveArticle(
        {
          section,
          kind,
          language: isSnippet ? language : "",
          code: isSnippet ? code : "",
          title,
          summary,
          category,
          admin_path: adminPath,
          requires,
          access_level: accessLevel,
          access_notes: accessNotes,
          tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
          html: ed.getHTML(),
        },
        article?.id,
      );
      setDirty(false);
      router.push(`/article?slug=${encodeURIComponent(saved.slug)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save article.");
      setSaving(false);
    }
  }

  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void saveRef.current();
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, []);
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;

  const noun = isSnippet ? "snippet" : isDev ? "dev guide" : "article";
  const typeValue = isSnippet ? "snippet" : isDev ? "dev" : "client";
  const catList = section === initialSection ? categories : categoriesFor(section);
  function changeType(v: string) {
    const nextSection: Section = v === "client" ? "client" : "dev";
    const nextKind: Kind = v === "snippet" ? "snippet" : "guide";
    setSection(nextSection);
    setKind(nextKind);
    if (!article && !dirty && ed) {
      // Untouched new article: swap in the matching starter template.
      ed.commands.setContent(nextKind === "snippet" ? SNIPPET_TEMPLATE : nextSection === "dev" ? DEV_TEMPLATE : TEMPLATE, { emitUpdate: false });
    }
    if (article) setDirty(true);
  }
  const touch = <T,>(set: (v: T) => void) => (v: T) => { set(v); setDirty(true); };

  return (
    <div className={`container narrow editor-page ${isSnippet ? "editor-snippet" : ""}`}>
      <div className="editor-head">
        <h1 className="page-title">{article ? `Edit ${noun}` : `New ${noun}`}</h1>
        <div className="actions">
          <button className="btn" onClick={() => router.back()}>Cancel</button>
          <button className="btn primary" onClick={save} disabled={saving} title="Ctrl+S">{saving ? "Saving…" : `Save ${noun}`}</button>
        </div>
      </div>
      <div className="type-switch" role="radiogroup" aria-label="Article type">
        <span className="tb-label">Type</span>
        {([["client", "Client work"], ["dev", "Dev guide"], ["snippet", "Code snippet"]] as const).map(([v, label]) => (
          <button key={v} type="button" role="radio" aria-checked={typeValue === v} className={`type-opt ${v} ${typeValue === v ? "on" : ""}`} onClick={() => changeType(v)}>
            {label}
          </button>
        ))}
      </div>
      {error && <div className="error">{error}</div>}
      <input className="title-input" placeholder={isSnippet ? "Title, e.g. Fetch cart JSON with async/await" : isDev ? "Title, e.g. Fix: Liquid error 'undefined method' in collection template" : "Title, e.g. How to add a custom font to a client's theme"} value={title} onChange={(e) => touch(setTitle)(e.target.value)} />
      <textarea className="summary-input" rows={2} placeholder={isSnippet ? "What does this code do, in one or two sentences? (shown in search results, improves search)" : "One or two sentences: when should someone use this article? (improves search)"} value={summary} onChange={(e) => touch(setSummary)(e.target.value)} />
      {isSnippet && (
        <div className="code-editor">
          <div className="code-editor-bar">
            <strong>Main code <small>(this is what the Copy button on search results copies)</small></strong>
            <select value={language} onChange={(e) => touch(setLanguage)(e.target.value)} aria-label="Language">
              {SNIPPET_LANGS.map((l) => <option key={l}>{l}</option>)}
            </select>
          </div>
          <div className="code-stack">
          <pre className="code-hl-layer" aria-hidden="true"><code className="hl" dangerouslySetInnerHTML={{ __html: highlightCode(code, language) + "\n" }} /></pre>
          <textarea
            className="code-input"
            spellCheck={false}
            value={code}
            placeholder="Paste your code here"
            onChange={(e) => touch(setCode)(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Tab") {
                e.preventDefault();
                const t = e.currentTarget;
                const { selectionStart: a, selectionEnd: b } = t;
                const next = code.slice(0, a) + "  " + code.slice(b);
                setCode(next);
                setDirty(true);
                requestAnimationFrame(() => { t.selectionStart = t.selectionEnd = a + 2; });
              }
            }}
          />
          </div>
        </div>
      )}
      <div className="fields">
        {!isSnippet && (
          <label>Category<input list="cats" value={category} onChange={(e) => touch(setCategory)(e.target.value)} placeholder={isDev ? "e.g. Bug fixes" : "e.g. Liquid & sections"} />
            <datalist id="cats">{catList.map((c) => <option key={c} value={c} />)}</datalist></label>
        )}
        <label>Tags (comma separated)<input value={tags} onChange={(e) => touch(setTags)(e.target.value)} placeholder={isDev ? "liquid, cart, ajax" : "liquid, dawn, metafields"} /></label>
        {!isDev && <label>Where in the Shopify admin<input value={adminPath} onChange={(e) => touch(setAdminPath)(e.target.value)} placeholder="Online Store > Themes > Edit code" /></label>}
        <label>{isSnippet ? "Works with / needs" : "Requires / applies to"}<input value={requires} onChange={(e) => touch(setRequires)(e.target.value)} placeholder={isDev ? "Dawn 15+, Node 20, Shopify CLI 3…" : "Shopify Plus, OS 2.0 theme, Partner/collaborator access…"} /></label>
      </div>
      {!isDev && <div className="access-box">
        <label>Access / permission required
          <select value={accessLevel} onChange={(e) => setAccessLevel(e.target.value)}>
            <option value="">Not specified</option>
            {ACCESS_LEVELS.map((l) => <option key={l}>{l}</option>)}
          </select>
        </label>
        <label>Specific permissions, and what happens without them
          <textarea rows={2} value={accessNotes} onChange={(e) => setAccessNotes(e.target.value)}
            placeholder="e.g. Needs Themes + Settings permissions. Without admin access you can't edit code; ask the client to add you or send a collaborator request." />
        </label>
      </div>}
      <div className="format-guide">
        <strong>{isSnippet ? "Notes below the code (optional)" : `How to format this ${noun}`}</strong>
        <ul>
          <li><span className="fg-pill section">Section (H2)</span> {isSnippet ? "when to use / how it works" : "main parts of the playbook"}</li>
          {!isSnippet && <li><span className="fg-pill steps">1. Steps</span> numbered how-to actions</li>}
          <li><span className="fg-pill tip">Tip / Warning</span> callouts for advice or risks</li>
          {!isDev && <li><span className="fg-pill ui">UI label</span> Shopify button or menu names</li>}
          <li><span className="fg-pill code">Code block</span> {isSnippet ? "extra variants, each gets its own Copy button" : "commands, Liquid, CSS, or file names"}</li>
        </ul>
      </div>
      {ed && <Toolbar ed={ed} upload={() => fileRef.current?.click()} />}
      <EditorContent editor={ed} />
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadFile(f); e.target.value = ""; }} />
    </div>
  );
}
