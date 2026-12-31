// Runs during each Vercel build: creates the dashboard's tables if this copy has its own
// database (Vercel's Supabase integration). Never fails the build.
import { readFile } from "node:fs/promises";
const url = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL;
if (!url) {
  console.log("setup-db: no database connected, skipping (the dashboard works without one).");
} else {
  try {
    const { default: postgres } = await import("postgres");
    const sql = postgres(url, { ssl: "require", max: 1, connect_timeout: 15, prepare: false });
    await sql.unsafe(await readFile(new URL("../supabase/setup.sql", import.meta.url), "utf8")).simple();
    await sql.unsafe("notify pgrst, 'reload schema'");
    await sql.end({ timeout: 5 });
    console.log("setup-db: tables are ready.");
  } catch (e) {
    console.log("setup-db: couldn't set up tables now:", e.message, "(the Connect page can retry)");
  }
}
