import { teaAllowed } from "./feeds";
import { personalAllowed, lockedReason } from "./access";
import type { Result } from "./result";
import { sb, supabaseConfigured } from "./supabase";

// The optional morning digest: written once a day by a scheduled run (Supabase table
// dashboard_digest, or POST /api/digest), read here.
export type DigestEmail = { from: string; subject: string; why?: string; needs_reply?: boolean };
export type DigestTodo = { title: string; due?: string; done?: boolean };
export type DigestTask = { title: string; state: string; note?: string };
export type DigestTea = { headline: string; source: string; url: string; blurb?: string };
export type Digest = { date: string; summary?: string; email: DigestEmail[]; todos: DigestTodo[]; claude: DigestTask[]; tea: DigestTea[]; created_at: string };

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const list = <T,>(v: unknown, map: (x: any) => T | null, max = 12): T[] =>
  Array.isArray(v) ? v.map(map).filter((x): x is T => x !== null).slice(0, max) : [];

// Accepts loose input and keeps only the fields the card shows.
export function cleanDigest(raw: any): Omit<Digest, "created_at"> | null {
  if (!raw || typeof raw !== "object") return null;
  const date = str(raw.date, 10) || new Date().toISOString().slice(0, 10);
  return {
    date,
    summary: str(raw.summary, 280) || undefined,
    email: list(raw.email, (e) => (str(e?.subject) ? { from: str(e.from, 80), subject: str(e.subject, 140), why: str(e.why, 160) || undefined, needs_reply: e.needs_reply === true } : null)),
    todos: list(raw.todos, (t) => (str(t?.title) ? { title: str(t.title, 140), due: str(t.due, 40) || undefined, done: t.done === true } : null)),
    claude: list(raw.claude, (t) => (str(t?.title) ? { title: str(t.title, 140), state: str(t.state, 40) || "open", note: str(t.note, 160) || undefined } : null)),
    // Optional: extra stories for the Top tea pop-out. Only https links are kept.
    tea: list(raw.tea, (t) => {
      const url = str(t?.url, 500);
      return str(t?.headline) && teaAllowed(str(t.headline, 160), str(t?.source, 40), url) && /^https:\/\/[^\s"'<>]+$/.test(url)
        ? { headline: str(t.headline, 160), source: str(t.source, 40) || "Trending", url, blurb: str(t.blurb, 200) || undefined }
        : null;
    }, 6),
  };
}

export async function getDigest(): Promise<Result<Digest>> {
  if (!personalAllowed) return { ok: false, reason: lockedReason };
  if (!supabaseConfigured) return { ok: false, reason: "Add the Supabase settings in Vercel" };
  try {
    const res = await sb("dashboard_digest?select=created_at,digest&order=created_at.desc&limit=1");
    if (!res.ok) return { ok: false, reason: res.status === 404 ? "Run supabase/setup.sql in Supabase" : `Supabase answered ${res.status}` };
    const rows = (await res.json()) as { created_at: string; digest: unknown }[];
    const d = rows[0] && cleanDigest(rows[0].digest);
    if (!d) return { ok: false, reason: "No digest yet" };
    return { ok: true, data: { ...d, created_at: rows[0].created_at } };
  } catch (e) {
    return { ok: false, reason: (e as Error).message };
  }
}
