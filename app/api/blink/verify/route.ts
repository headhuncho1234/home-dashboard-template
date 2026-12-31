import { NextResponse, type NextRequest } from "next/server";
import { verifyCode, type Pending } from "@/lib/blink/oauth";
import { saveTokens } from "@/lib/blink/client";
import { deleteSecret, getSecret } from "@/lib/secrets";

// Step 2 of Blink sign-in: the code Blink texted or emailed.
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const { code } = await req.json().catch(() => ({}));
  if (typeof code !== "string" || !/^\d{4,8}$/.test(code.trim())) {
    return NextResponse.json({ state: "error", reason: "Enter the code Blink sent you" }, { status: 400 });
  }
  const pending = await getSecret<Pending>("blink_pending");
  if (!pending || Date.now() - pending.at > 10 * 60_000) {
    return NextResponse.json({ state: "error", reason: "That sign-in expired. Start again" }, { status: 400 });
  }
  try {
    const tokens = await verifyCode(pending, code.trim());
    if (!tokens) return NextResponse.json({ state: "error", reason: "Blink didn't accept that code" }, { status: 400 });
    await saveTokens(tokens, pending.hardwareId);
    await deleteSecret("blink_pending");
    return NextResponse.json({ state: "done" });
  } catch (e) {
    return NextResponse.json({ state: "error", reason: (e as Error).message }, { status: 500 });
  }
}
