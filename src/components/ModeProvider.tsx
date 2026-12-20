"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Kind, Section } from "@/lib/storage";

// "client" = client work side, "dev" = developer side. Sub-tab only matters in dev.
export type Mode = Section | "all";
export type Sub = "guides" | "snippets";
const KEY = "kc-mode";

type Ctx = {
  mode: Mode;
  sub: Sub;
  setMode: (m: Mode) => void;
  setSub: (s: Sub) => void;
  /** Used by the article pages so the theme always matches what you are looking at. */
  showFor: (section: Section, kind: Kind) => void;
};

const ModeCtx = createContext<Ctx>({ mode: "client", sub: "guides", setMode: () => {}, setSub: () => {}, showFor: () => {} });
export const useMode = () => useContext(ModeCtx);

export function ModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<Mode>("client");
  const [sub, setSubState] = useState<Sub>("guides");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
      if (saved.mode === "dev" || saved.mode === "all") setModeState(saved.mode);
      if (saved.sub === "snippets") setSubState("snippets");
    } catch {}
  }, []);

  useEffect(() => {
    document.documentElement.dataset.mode = mode;
    document.documentElement.dataset.sub = mode === "dev" ? sub : "";
    try {
      localStorage.setItem(KEY, JSON.stringify({ mode, sub }));
    } catch {}
  }, [mode, sub]);

  const setMode = useCallback((m: Mode) => setModeState(m), []);
  const setSub = useCallback((s: Sub) => setSubState(s), []);
  const showFor = useCallback((section: Section, kind: Kind) => {
    // In All mode keep the neutral theme while reading.
    setModeState((cur) => (cur === "all" ? cur : section));
    if (section === "dev") setSubState(kind === "snippet" ? "snippets" : "guides");
  }, []);

  return <ModeCtx.Provider value={{ mode, sub, setMode, setSub, showFor }}>{children}</ModeCtx.Provider>;
}

/** Runs before hydration to avoid a flash of the wrong colors. */
export const MODE_BOOT_SCRIPT = `try{var s=JSON.parse(localStorage.getItem("${KEY}")||"{}");var d=document.documentElement;d.dataset.mode=s.mode==="dev"||s.mode==="all"?s.mode:"client";d.dataset.sub=s.mode==="dev"&&s.sub==="snippets"?"snippets":"guides"}catch(e){}`;
