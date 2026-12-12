"use client";
import { useEffect, useState } from "react";
import { RequireAuth, useAuth } from "@/components/AuthProvider";
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabase, type Profile } from "@/lib/supabase";

function AdminPanel() {
  const { user } = useAuth();
  const [members, setMembers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [inviting, setInviting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const setPasswordUrl = () => {
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
    return `${window.location.origin}${basePath}/set-password/`;
  };

  async function authFetch(path: string, body: Record<string, unknown>) {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) throw new Error("You must be signed in.");
    const res = await fetch(`${SUPABASE_URL}/functions/v1/${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || data.message || `Request failed (HTTP ${res.status})`);
    return data;
  }

  async function loadMembers() {
    setLoading(true);
    const { data, error: err } = await supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: true });
    if (err) setError(err.message);
    else setMembers((data as Profile[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    void loadMembers();
  }, []);

  async function inviteUser(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    const clean = email.trim().toLowerCase();
    if (!clean) return;
    setInviting(true);
    try {
      await authFetch("invite-user", { email: clean, redirectTo: setPasswordUrl() });
      setMessage(`Invite email sent to ${clean}. They will get a link to set their password.`);
      setEmail("");
      await loadMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invite failed");
    } finally {
      setInviting(false);
    }
  }

  async function sendPasswordReset(m: Profile) {
    setError("");
    setMessage("");
    setBusyId(m.id);
    try {
      const { error: err } = await supabase.auth.resetPasswordForEmail(m.email, {
        redirectTo: setPasswordUrl(),
      });
      if (err) setError(err.message);
      else setMessage(`Password reset email sent to ${m.email}.`);
    } finally {
      setBusyId(null);
    }
  }

  async function toggleActive(m: Profile) {
    if (m.id === user?.id) return;
    setError("");
    setMessage("");
    setBusyId(m.id);
    try {
      const { error: err } = await supabase
        .from("profiles")
        .update({ active: !m.active })
        .eq("id", m.id);
      if (err) setError(err.message);
      else {
        setMessage(`${m.email} is now ${!m.active ? "active" : "deactivated"}.`);
        await loadMembers();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function deleteUser(m: Profile) {
    if (m.id === user?.id) return;
    if (
      !confirm(
        `Permanently delete ${m.email}?\n\nThis removes them from Auth and the members list. They will need a new invite to join again.`,
      )
    ) {
      return;
    }
    setError("");
    setMessage("");
    setBusyId(m.id);
    try {
      await authFetch("delete-user", { userId: m.id });
      setMessage(`${m.email} was permanently deleted.`);
      await loadMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="container narrow">
      <h1 className="page-title" style={{ marginBottom: 6 }}>Organization Admin</h1>
      <p className="empty" style={{ marginBottom: 24 }}>
        Invite teammates, send password resets, deactivate access, or permanently delete wrong invites.
      </p>

      {error && <div className="error">{error}</div>}
      {message && <div className="notice">{message}</div>}

      <form onSubmit={inviteUser} className="searchbar" style={{ marginBottom: 32 }}>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="teammate@chaster.ge"
        />
        <button className="btn primary" type="submit" disabled={inviting}>
          {inviting ? "Sending invite…" : "Invite member"}
        </button>
      </form>

      <h2 className="section-title">Members ({members.length})</h2>
      {loading ? (
        <p className="empty">Loading members…</p>
      ) : (
        <ul className="results">
          {members.map((m) => (
            <li
              key={m.id}
              className="result"
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}
            >
              <div>
                <div style={{ fontWeight: 600 }}>{m.email}</div>
                <div className="meta" style={{ marginTop: 4 }}>
                  <span className={m.role === "superadmin" ? "pill cat" : "pill"}>{m.role}</span>
                  <span className="pill">{m.active ? "Active" : "Disabled"}</span>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn"
                  disabled={busyId === m.id}
                  onClick={() => void sendPasswordReset(m)}
                >
                  Send password reset
                </button>
                {m.id !== user?.id && (
                  <>
                    <button
                      type="button"
                      className={m.active ? "btn danger" : "btn"}
                      disabled={busyId === m.id}
                      onClick={() => void toggleActive(m)}
                    >
                      {m.active ? "Deactivate" : "Reactivate"}
                    </button>
                    <button
                      type="button"
                      className="btn danger"
                      disabled={busyId === m.id}
                      onClick={() => void deleteUser(m)}
                    >
                      Delete forever
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function AdminPage() {
  return (
    <RequireAuth superadminOnly>
      <AdminPanel />
    </RequireAuth>
  );
}
