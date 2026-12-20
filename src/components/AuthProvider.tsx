"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase, type Profile } from "@/lib/supabase";
import Logo from "./Logo";
import { useMode } from "./ModeProvider";
import { useTheme } from "./ThemeProvider";

type AuthCtx = {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const Ctx = createContext<AuthCtx>({
  user: null,
  profile: null,
  loading: true,
  signOut: async () => {},
  refreshProfile: async () => {},
});

export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);

  async function loadProfile(u: User | null) {
    if (!u) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }
    setProfileLoading(true);
    try {
      const { data } = await supabase.from("profiles").select("*").eq("id", u.id).maybeSingle();
      setProfile((data as Profile) ?? null);
    } finally {
      setProfileLoading(false);
    }
  }

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setUser(data.session?.user ?? null);
      setAuthLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (authLoading) return;
    void loadProfile(user);
  }, [authLoading, user?.id]);

  async function signOut() {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
  }

  async function refreshProfile() {
    await loadProfile(user);
  }

  const loading = authLoading || profileLoading;

  return (
    <Ctx.Provider value={{ user, profile, loading, signOut, refreshProfile }}>
      {children}
    </Ctx.Provider>
  );
}

export function TopBar() {
  const { user, profile, signOut } = useAuth();
  const router = useRouter();
  const isActive = Boolean(user && profile?.active);
  const { mode, sub, setMode } = useMode();
  const { theme, toggle: toggleTheme } = useTheme();
  const pathname = usePathname();
  const newHref =
    mode === "dev" ? `/new?section=dev&kind=${sub === "snippets" ? "snippet" : "guide"}` : "/new?section=client&kind=guide";
  const newLabel = mode === "dev" ? (sub === "snippets" ? "+ New snippet" : "+ New dev guide") : "+ New article";

  return (
    <header className="topbar">
      <Link href="/" className="brand" title="Back to search">
        <Logo />
        <span>
          Knowledge Center<small>{mode === "dev" ? "Developer workspace" : mode === "all" ? "Everything" : "Client work playbooks"}</small>
        </span>
      </Link>
      {isActive ? (
        <div className="mode-toggle" role="tablist" aria-label="Workspace" data-active={mode}>
          <span className="mode-thumb" aria-hidden="true" />
          {(
            [
              ["client", "Client Work"],
              ["dev", "Developer"],
              ["all", "All"],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              className={mode === m ? "on" : ""}
              onClick={() => {
                setMode(m);
                if (pathname !== "/" && pathname !== "/index") router.push("/");
              }}
            >
              {label}
            </button>
          ))}
        </div>
      ) : (
        <span />
      )}
      <nav>
        <button type="button" className="theme-btn" onClick={toggleTheme} title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} aria-label="Toggle dark mode">
          {theme === "dark" ? "☀️" : "🌙"}
        </button>
        {isActive && (
          <>
            <Link href="/">Search</Link>
            {profile?.role === "superadmin" && <Link href="/admin">Admin</Link>}
            <Link href={newHref} className="btn primary">{newLabel}</Link>
            <button
              type="button"
              className="btn"
              onClick={async () => {
                await signOut();
                router.push("/login");
              }}
            >
              Sign out
            </button>
          </>
        )}
        {!isActive && (
          <Link href="/login" className="btn primary">Sign in</Link>
        )}
      </nav>
    </header>
  );
}

export function RequireAuth({
  children,
  superadminOnly = false,
}: {
  children: React.ReactNode;
  superadminOnly?: boolean;
}) {
  const { user, profile, loading, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user && pathname !== "/login" && pathname !== "/set-password") {
      router.replace("/login");
    }
  }, [loading, user, pathname, router]);

  if (loading) {
    return (
      <div className="container narrow">
        <p className="empty">Loading…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container narrow">
        <h1>Sign in required</h1>
        <p className="empty">Please sign in with your organization email to access Knowledge Center.</p>
        <Link href="/login" className="btn primary">Go to sign in</Link>
      </div>
    );
  }

  if (!profile || !profile.active) {
    return (
      <div className="container narrow">
        <h1>Access disabled</h1>
        <p className="empty">
          Your account ({user.email}) is not active in this organization. Contact your superadmin.
        </p>
        <button type="button" className="btn" onClick={() => void signOut()}>
          Sign out
        </button>
      </div>
    );
  }

  if (superadminOnly && profile.role !== "superadmin") {
    return (
      <div className="container narrow">
        <h1>Superadmin only</h1>
        <p className="empty">You do not have permission to view the admin panel.</p>
        <Link href="/" className="btn">← Back to search</Link>
      </div>
    );
  }

  return <>{children}</>;
}
