import { Node, Mark, mergeAttributes } from "@tiptap/core";

import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { Prism, grammarFor, resolveLang } from "@/lib/highlight";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    fontSize: { setFontSize: (size: string) => ReturnType; unsetFontSize: () => ReturnType };
  }
}

/**
 * Per-text font size (stored on the textStyle mark, like color).
 * The size sticks while you keep typing in the same paragraph/line and resets when you press Enter.
 */
export const FontSize = Extension.create({
  name: "fontSize",
  addGlobalAttributes() {
    return [
      {
        // Code blocks cannot hold marks, so their size is stored on the block itself.
        types: ["codeBlock"],
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (el) => (el as HTMLElement).style.fontSize || null,
            renderHTML: (a) => (a.fontSize ? { style: `font-size: ${a.fontSize}` } : {}),
          },
        },
      },
      {
        types: ["textStyle"],
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (el) => (el as HTMLElement).style.fontSize || null,
            renderHTML: (a) => (a.fontSize ? { style: `font-size: ${a.fontSize}` } : {}),
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setFontSize: (size) => ({ chain, editor }) =>
        editor.isActive("codeBlock")
          ? chain().updateAttributes("codeBlock", { fontSize: size }).run()
          : chain().setMark("textStyle", { fontSize: size }).run(),
      unsetFontSize: () => ({ chain, editor }) =>
        editor.isActive("codeBlock")
          ? chain().updateAttributes("codeBlock", { fontSize: null }).run()
          : chain().setMark("textStyle", { fontSize: null }).removeEmptyTextStyle().run(),
    };
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        // When Enter creates a new empty block, drop the font size so it does not carry over.
        appendTransaction: (trs, oldState, newState) => {
          if (!trs.some((t) => t.docChanged) || !newState.selection.empty) return null;
          const { $from } = newState.selection;
          if ($from.parent.content.size !== 0) return null;
          if (oldState.selection.$from.parent === $from.parent) return null;
          const type = newState.schema.marks.textStyle;
          const marks = newState.storedMarks ?? $from.marks();
          const m = marks.find((x) => x.type === type);
          if (!m || !m.attrs.fontSize) return null;
          const rest = marks.filter((x) => x !== m);
          const cleaned = { ...m.attrs, fontSize: null };
          const hasOther = Object.values(cleaned).some(Boolean);
          return newState.tr.setStoredMarks(hasOther ? [...rest, type.create(cleaned)] : rest);
        },
      }),
    ];
  },
});

/** Makes the visual step numbers honor the list's `start` value (so numbering can continue after a break). */
export const StepStart = Extension.create({
  name: "stepStart",
  addGlobalAttributes() {
    return [
      {
        types: ["orderedList"],
        attributes: {
          stepStyle: {
            default: null,
            parseHTML: () => null,
            renderHTML: (a) => (Number(a.start) > 1 ? { style: `counter-reset: step ${Number(a.start) - 1}` } : {}),
          },
        },
      },
    ];
  },
});

/** Live syntax coloring inside code blocks while editing (same colors as the reader). */
const hlKey = new PluginKey("codeHighlight");
type PNode = import("@tiptap/pm/model").Node;
function buildHighlights(doc: PNode): DecorationSet {
  const decos: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== "codeBlock") return;
    const text = node.textContent;
    const g = grammarFor(resolveLang(node.attrs.language as string | null, text));
    if (!g || !text) return false;
    const walk = (tokens: (string | Prism.Token)[], start: number): number => {
      let at = start;
      for (const t of tokens) {
        if (typeof t === "string") {
          at += t.length;
          continue;
        }
        const len = (t as { length: number }).length;
        const alias = Array.isArray(t.alias) ? t.alias : t.alias ? [t.alias] : [];
        decos.push(Decoration.inline(at, at + len, { class: ["token", t.type, ...alias].join(" ") }));
        if (Array.isArray(t.content)) walk(t.content, at);
        else if (typeof t.content !== "string") walk([t.content as Prism.Token], at);
        at += len;
      }
      return at;
    };
    walk(Prism.tokenize(text, g.grammar), pos + 1);
    return false;
  });
  return DecorationSet.create(doc, decos);
}
export const CodeHighlight = Extension.create({
  name: "codeHighlight",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: hlKey,
        state: {
          init: (_c, { doc }) => buildHighlights(doc),
          apply: (tr, old) => (tr.docChanged || tr.getMeta("rehl") ? buildHighlights(tr.doc) : old),
        },
        props: { decorations: (state) => hlKey.getState(state) },
      }),
    ];
  },
});

export type CalloutType = "tip" | "info" | "warning" | "danger";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    callout: { toggleCallout: (type: CalloutType) => ReturnType };
  }
}

export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  addAttributes() {
    return {
      type: {
        default: "info",
        parseHTML: (el) => el.getAttribute("data-callout") || "info",
        renderHTML: (a) => ({ "data-callout": a.type, class: `callout callout-${a.type}` }),
      },
    };
  },
  parseHTML() { return [{ tag: "div[data-callout]" }]; },
  renderHTML({ HTMLAttributes }) { return ["div", mergeAttributes(HTMLAttributes), 0]; },
  addCommands() {
    return {
      toggleCallout: (type) => ({ commands, editor }) =>
        editor.isActive("callout", { type }) ? commands.lift("callout") : editor.isActive("callout") ? commands.updateAttributes("callout", { type }) : commands.wrapIn("callout", { type }),
    };
  },
});

// Names of buttons, menus and fields in the Shopify admin, shown as key-cap chips.
export const UILabel = Mark.create({
  name: "uiLabel",
  parseHTML() { return [{ tag: "kbd" }]; },
  renderHTML({ HTMLAttributes }) { return ["kbd", mergeAttributes(HTMLAttributes), 0]; },
  addCommands() {
    return { toggleUILabel: () => ({ commands }: { commands: { toggleMark: (n: string) => boolean } }) => commands.toggleMark("uiLabel") } as never;
  },
});

export const ScenarioSummary = Node.create({
  name: "scenarioSummary",
  content: "inline*",
  defining: true,
  parseHTML() { return [{ tag: "summary" }]; },
  renderHTML({ HTMLAttributes }) { return ["summary", mergeAttributes(HTMLAttributes), 0]; },
});

// A collapsible scenario. The editor keeps it open; saved articles are shown closed.
export const Scenario = Node.create({
  name: "scenario",
  group: "block",
  content: "scenarioSummary block+",
  defining: true,
  parseHTML() { return [{ tag: "details" }]; },
  renderHTML({ HTMLAttributes }) { return ["details", mergeAttributes(HTMLAttributes, { open: "", class: "scenario" }), 0]; },
});
