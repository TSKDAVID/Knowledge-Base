import { Node, Mark, mergeAttributes } from "@tiptap/core";

import { Extension } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";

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
      setFontSize: (size) => ({ chain }) => chain().setMark("textStyle", { fontSize: size }).run(),
      unsetFontSize: () => ({ chain }) => chain().setMark("textStyle", { fontSize: null }).removeEmptyTextStyle().run(),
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
