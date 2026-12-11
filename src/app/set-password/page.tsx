"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function SetPasswordPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function init() {
      // Handle PKCE ?code=... if present
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      if (code) {
        await supabase.auth.exchangeCodeForSession(code);
      }
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;
      if (data.session?.user) {
        setHasSession(true);
        setEmail(data.session.user.email ?? "");
      }
      setReady(true);
    }

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setHasSession(true);
        setEmail(session.user.email ?? "");
        setReady(true);
      }
    });

    void init();
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setSaving(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setDone(true);
    setTimeout(() => router.replace("/"), 1200);
  }

  if (!ready) {
    return (
      <div className="container narrow" style={{ maxWidth: 440 }}>
        <p className="empty">Verifying invite link…</p>
      </div>
    );
  }

  if (!hasSession) {
    return (
      <div className="container narrow" style={{ maxWidth: 440 }}>
        <h1 className="page-title">Invite link expired or invalid</h1>
        <p className="empty">Ask your superadmin to send a new invite link, or sign in if you already set a password.</p>
        <Link href="/login" className="btn primary">Go to sign in</Link>
      </div>
    );
  }

  return (
    <div className="container narrow" style={{ maxWidth: 440 }}>
      <h1 className="page-title" style={{ marginBottom: 8 }}>Set your password</h1>
      <p className="empty" style={{ marginBottom: 20 }}>
        Welcome{email ? `, ${email}` : ""}! Choose a password to activate your Knowledge Center account.
      </p>
      {error && <div className="error">{error}</div>}
      {done ? (
        <div className="notice">Password saved! Redirecting to Knowledge Center…</div>
      ) : (
        <form onSubmit={onSubmit} style={{ display: "grid", gap: 14 }}>
          <label style={{ display: "grid", gap: 6, fontSize: 14, fontWeight: 500 }}>
            New password
            <input
              type="password"
              required
              minLength={6}
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              style={{ padding: "10px 12px", border: "1px solid var(--border)", borderRadius: 10, fontSize: 15 }}
            />
          </label>
          <label style={{ display: "grid", gap: 6, fontSize: 14, fontWeight: 500 }}>
            Confirm password
            <input
              type="password"
              required
              minLength={6}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Repeat password"
              style={{ padding: "10px 12px", border: "1px solid var(--border)", borderRadius: 10, fontSize: 15 }}
            />
          </label>
          <button className="btn primary" type="submit" disabled={saving}>
            {saving ? "Saving…" : "Set password & enter"}
          </button>
        </form>
      )}
    </div>
  );
}
