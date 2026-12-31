import { timingSafeEqual } from "node:crypto";
import { cleanDigest } from "@/lib/digest";
import { sb, supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

function authorized(req: Request) {
  const secret = process.env.DIGEST_WEBHOOK_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

// The morning run can post the digest here instead of writing to Supabase directly.
export async function POST(req: Request) {
  if (!authorized(req)) return new Response("Unauthorized", { status: 401 });
  if (!supabaseConfigured) return new Response("Storage not configured", { status: 503 });
  const raw = await req.text();
  if (raw.length > 100_000) return new Response("Too large", { status: 413 });
  let digest;
  try {
    digest = cleanDigest(JSON.parse(raw));
  } catch {
    return new Response("Expected JSON", { status: 400 });
  }
  if (!digest) return new Response("Expected a digest object", { status: 400 });
  const res = await sb("dashboard_digest", { method: "POST", headers: { prefer: "return=minimal" }, body: JSON.stringify({ digest }) });
  if (!res.ok) return new Response("Couldn't store the digest", { status: 502 });
  return Response.json({ ok: true });
}
