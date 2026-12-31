import { readFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";

// Creates the dashboard's tables in its own database. Vercel's Supabase integration gives the
// project POSTGRES_URL_NON_POOLING, so this runs with no typing: at build time (scripts/setup-db.mjs)
// and from the Connect page's "Set up now" button. Safe to run again: every statement is "if not exists".
export const dbUrl = () => process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL || "";

export async function setupDatabase(): Promise<{ ok: boolean; reason?: string }> {
  const url = dbUrl();
  if (!url) return { ok: false, reason: "No database is connected to this copy yet" };
  const sql = postgres(url, { ssl: "require", max: 1, idle_timeout: 5, connect_timeout: 15, prepare: false });
  try {
    const script = await readFile(path.join(process.cwd(), "supabase", "setup.sql"), "utf8");
    await sql.unsafe(script).simple();
    // Ask Supabase's API to see the new tables right away.
    await sql.unsafe("notify pgrst, 'reload schema'");
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: (e as Error).message.slice(0, 200) };
  } finally {
    await sql.end({ timeout: 5 }).catch(() => {});
  }
}
