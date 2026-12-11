import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://cclusnsrztweikzcilne.supabase.co";

export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNjbHVzbnNyenR3ZWlremNpbG5lIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5NzU3MDcsImV4cCI6MjExMjU1MTcwN30.4n9GEWqGb72kfJUOWAGMIJEia6hoAl0kiqHJ-tOfLfQ";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export type Profile = {
  id: string;
  email: string;
  role: "superadmin" | "member";
  active: boolean;
  created_at: string;
};
