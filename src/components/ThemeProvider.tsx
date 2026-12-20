"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

export type Theme = "light" | "dark";
const KEY = "kc-theme";

const Ctx = createContext<{ theme: Theme; toggle: () => void }>({ theme: "light", toggle: () => {} });
export const useTheme = () => useContext(Ctx);

/** Light/dark preference. Saved per account (Supabase user metadata) and cached locally to avoid a flash. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");
  const signedIn = useRef(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(KEY) === "dark") setTheme("dark");
    } catch {}
    const apply = (meta: unknown, hasUser: boolean) => {
      signedIn.current = hasUser;
      const t = (meta as { theme?: string } | undefined)?.theme;
      if (hasUser && (t === "dark" || t === "light")) setTheme(t);
    };
    supabase.auth.getSession().then(({ data }) => apply(data.session?.user.user_metadata, !!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => apply(session?.user.user_metadata, !!session));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(KEY, theme);
    } catch {}
  }, [theme]);

  const toggle = useCallback(() => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    if (signedIn.current) void supabase.auth.updateUser({ data: { theme: next } });
  }, [theme]);

  return <Ctx.Provider value={{ theme, toggle }}>{children}</Ctx.Provider>;
}

export const THEME_BOOT_SCRIPT = `try{if(localStorage.getItem("${KEY}")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;
