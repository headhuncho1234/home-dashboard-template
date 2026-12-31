import { personalAllowed } from "@/lib/access";
import { setupDatabase } from "@/lib/dbsetup";

// "Set up now" on the Connect page. Behind the dashboard password (proxy.ts).
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST() {
  if (!personalAllowed) return Response.json({ ok: false, reason: "Add a dashboard password first" }, { status: 403 });
  return Response.json(await setupDatabase());
}
