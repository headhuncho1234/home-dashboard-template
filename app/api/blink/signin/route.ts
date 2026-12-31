import { NextResponse, type NextRequest } from "next/server";
import { startSignin } from "@/lib/blink/oauth";
import { saveTokens } from "@/lib/blink/client";
import { deleteSecret, setSecret } from "@/lib/secrets";

// Step 1 of Blink sign-in. The password is used once to sign in and is never stored.
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const { email, password } = await req.json().catch(() => ({}));
  if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
    return NextResponse.json({ state: "error", reason: "Enter your Blink email and password" }, { status: 400 });
  }
  try {
    const r = await startSignin(email.trim(), password);
    if (r.state === "2fa") {
      await setSecret("blink_pending", r.pending);
      return NextResponse.json({ state: "2fa" });
    }
    if (r.state === "done") {
      await saveTokens(r.tokens, r.hardwareId);
      await deleteSecret("blink_pending");
      return NextResponse.json({ state: "done" });
    }
    return NextResponse.json(r, { status: 400 });
  } catch (e) {
    return NextResponse.json({ state: "error", reason: (e as Error).message }, { status: 500 });
  }
}

// Disconnect: forget the saved Blink tokens.
export async function DELETE() {
  await deleteSecret("blink");
  await deleteSecret("blink_pending");
  return NextResponse.json({ state: "off" });
}
