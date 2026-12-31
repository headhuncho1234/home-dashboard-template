import { timingSafeEqual } from "node:crypto";
import { sb, supabaseConfigured } from "@/lib/supabase";
import { mirrorPayload } from "@/lib/healthsync";
import { healthSecret } from "@/lib/ownkeys";

export const dynamic = "force-dynamic";

function authorized(req: Request) {
  const secret = healthSecret();
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

// Health Auto Export's REST API automation posts here.
export async function POST(req: Request) {
  if (!authorized(req)) return new Response("Unauthorized", { status: 401 });
  if (!supabaseConfigured) return new Response("Storage not configured", { status: 503 });
  const raw = await req.text();
  if (raw.length > 5_000_000) return new Response("Too large", { status: 413 });
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("Expected JSON", { status: 400 });
  }
  const res = await sb("health_exports", {
    method: "POST",
    headers: { prefer: "return=minimal" },
    body: JSON.stringify({ payload }),
  });
  if (!res.ok) return new Response("Couldn't store the export", { status: 502 });
  await mirrorPayload(payload).catch(() => undefined);
  return Response.json({ ok: true });
}
