import { timingSafeEqual } from "node:crypto";

// The Locked page's password form. Sets the same cookie as opening /?key=... does.
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const key = process.env.DASH_ACCESS_KEY;
  const form = await req.formData().catch(() => null);
  const given = String(form?.get("password") ?? "");
  const ok = Boolean(key) && given.length === key!.length && timingSafeEqual(Buffer.from(given), Buffer.from(key!));
  const to = new URL(ok ? "/" : "/locked?wrong=1", req.url);
  const res = Response.redirect(to, 303);
  if (!ok) return res;
  const headers = new Headers(res.headers);
  headers.append("set-cookie", `dash_key=${encodeURIComponent(key!)}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`);
  return new Response(null, { status: 303, headers });
}
