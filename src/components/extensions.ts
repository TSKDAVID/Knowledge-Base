import { Node, Mark, mergeAttributes } from "@tiptap/core";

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
