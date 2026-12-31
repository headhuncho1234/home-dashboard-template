import { sb, supabaseConfigured } from "./supabase";
import { open, seal } from "./crypto";

// Small encrypted key/value store in Supabase (table dashboard_secrets).
export async function getSecret<T>(name: string): Promise<T | null> {
  if (!supabaseConfigured) return null;
  const res = await sb(`dashboard_secrets?name=eq.${encodeURIComponent(name)}&select=sealed`);
  if (!res.ok) return null;
  const rows = (await res.json()) as { sealed: string }[];
  return rows[0] ? open<T>(name, rows[0].sealed) : null;
}

export async function setSecret(name: string, value: unknown) {
  const res = await sb("dashboard_secrets?on_conflict=name", {
    method: "POST",
    headers: { prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ name, sealed: seal(name, value), updated_at: new Date().toISOString() }),
  });
  if (!res.ok) throw new Error(`Couldn't save ${name} (${res.status}). Has migration 002 run?`);
}

export async function deleteSecret(name: string) {
  await sb(`dashboard_secrets?name=eq.${encodeURIComponent(name)}`, { method: "DELETE" });
}
