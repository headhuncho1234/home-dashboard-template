import { NextResponse, type NextRequest } from "next/server";
import { blinkFetch, session, snapPath } from "@/lib/blink/client";

// Asks one camera for a fresh snapshot. Behind the access-key gate.
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const { kind, network, camera } = await req.json().catch(() => ({}));
  if (!["camera", "mini", "doorbell"].includes(kind) || !Number.isInteger(network) || !Number.isInteger(camera)) {
    return NextResponse.json({ ok: false, reason: "Bad request" }, { status: 400 });
  }
  const s = await session();
  if (!s) return NextResponse.json({ ok: false, reason: "Blink isn't signed in" }, { status: 409 });
  const res = await blinkFetch(s, snapPath(s, kind, network, camera), { method: "POST" });
  return NextResponse.json({ ok: res.ok }, { status: res.ok ? 200 : 502 });
}
