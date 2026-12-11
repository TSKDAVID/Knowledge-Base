"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";

export default function LoginPage() {
  const router = useRouter();
  const { user, profile, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!loading && user && profile?.active) {
      router.replace("/");
    }
  }, [loading, user, profile, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    const { error: err } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setSubmitting(false);
    if (err) {
      setError(err.message);
      return;
    }
    router.push("/");
  }

  return (
    <div className="container narrow" style={{ maxWidth: 440 }}>
      <h1 className="page-title" style={{ marginBottom: 8 }}>Sign in</h1>
      <p className="empty" style={{ marginBottom: 20 }}>
        Use your organization email and password to access Knowledge Center.
      </p>
      {error && <div className="error">{error}</div>}
      <form onSubmit={onSubmit} style={{ display: "grid", gap: 14 }}>
        <label style={{ display: "grid", gap: 6, fontSize: 14, fontWeight: 500 }}>
          Email
          <input
            type="email"
            required
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@chaster.ge"
            style={{ padding: "10px 12px", border: "1px solid var(--border)", borderRadius: 10, fontSize: 15 }}
          />
        </label>
        <label style={{ display: "grid", gap: 6, fontSize: 14, fontWeight: 500 }}>
          Password
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            style={{ padding: "10px 12px", border: "1px solid var(--border)", borderRadius: 10, fontSize: 15 }}
          />
        </label>
        <button className="btn primary" type="submit" disabled={submitting}>
          {submitting ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
