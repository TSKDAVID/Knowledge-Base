"use client";
import { useEffect, useState } from "react";

const KEY = "kc-sizes";
type Sizes = { text: number; code: number };
const DEFAULTS: Sizes = { text: 18.5, code: 16 };
const LIMITS = { text: [14, 30], code: [12, 30] } as const;

function read(): Sizes {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return DEFAULTS;
  }
}

function apply(s: Sizes) {
  const r = document.documentElement.style;
  r.setProperty("--prose-size", `${s.text}px`);
  r.setProperty("--code-size", `${s.code}px`);
}

/** Applies saved reading sizes on every page. */
export function SizeBoot() {
  useEffect(() => apply(read()), []);
  return null;
}

/** A- / A+ buttons for reading text or code. Saved in this browser and applied everywhere. */
export default function SizeControls({ what, label }: { what: "text" | "code"; label?: string }) {
  const [v, setV] = useState(DEFAULTS[what]);
  useEffect(() => setV(read()[what]), [what]);
  const change = (delta: number) => {
    const s = read();
    const [lo, hi] = LIMITS[what];
    s[what] = Math.min(hi, Math.max(lo, Math.round((s[what] + delta) * 10) / 10));
    localStorage.setItem(KEY, JSON.stringify(s));
    apply(s);
    setV(s[what]);
  };
  return (
    <span className="size-ctl" title={`${label ?? what} size`}>
      <button type="button" onClick={() => change(-1)} aria-label={`Smaller ${what}`}>A−</button>
      <span>{Math.round(v)}</span>
      <button type="button" onClick={() => change(1)} aria-label={`Larger ${what}`}>A+</button>
    </span>
  );
}
