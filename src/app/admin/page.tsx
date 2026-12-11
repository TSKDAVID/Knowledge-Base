"use client";
import { useEffect, useState } from "react";
import { RequireAuth, useAuth } from "@/components/AuthProvider";
import { supabase, type Profile } from "@/lib/supabase";

function AdminPanel() {
  const { user } = useAuth();
  const [members, setMembers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [inviting, setInviting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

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
      const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
      const redirectTo = `${window.location.origin}${basePath}/set-password/`;
      const { data, error: fnErr } = await supabase.functions.invoke("invite-user", {
        body: { email: clean, redirectTo },
      });
      if (fnErr) {
        setError(fnErr.message || "Invite failed. Make sure the invite-user Edge Function is deployed.");
      } else if (data?.error) {
        setError(data.error);
      } else {
        setMessage(`Invite email sent to ${clean}. They will get a link to set their password.`);
        setEmail("");
        await loadMembers();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invite failed");
    } finally {
      setInviting(false);
    }
  }

  async function toggleActive(m: Profile) {
    if (m.id === user?.id) return;
    setError("");
    const { error: err } = await supabase
      .from("profiles")
      .update({ active: !m.active })
      .eq("id", m.id);
    if (err) setError(err.message);
    else await loadMembers();
  }

  return (
    <div className="container narrow">
      <h1 className="page-title" style={{ marginBottom: 6 }}>Organization Admin</h1>
      <p className="empty" style={{ marginBottom: 24 }}>
        Invite team members by email. They will receive a link to set their password and access Knowledge Center.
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
            <li key={m.id} className="result" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <div>
                <div style={{ fontWeight: 600 }}>{m.email}</div>
                <div className="meta" style={{ marginTop: 4 }}>
                  <span className={m.role === "superadmin" ? "pill cat" : "pill"}>{m.role}</span>
                  <span className="pill">{m.active ? "Active" : "Disabled"}</span>
                </div>
              </div>
              {m.id !== user?.id && (
                <button
                  type="button"
                  className={m.active ? "btn danger" : "btn"}
                  onClick={() => void toggleActive(m)}
                >
                  {m.active ? "Deactivate" : "Reactivate"}
                </button>
              )}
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
