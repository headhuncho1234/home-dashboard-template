import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// Encrypts small secrets (Blink tokens, sign-in state) with a key derived from
// DASH_ACCESS_KEY, so a database or cookie leak alone doesn't expose them.
function key(purpose: string) {
  const base = process.env.DASH_ACCESS_KEY;
  if (!base) throw new Error("DASH_ACCESS_KEY is not set");
  return createHash("sha256").update(`${purpose}:${base}`).digest();
}

export function seal(purpose: string, value: unknown) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(purpose), iv);
  const data = Buffer.concat([c.update(JSON.stringify(value), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString("base64url");
}

export function open<T>(purpose: string, sealed: string): T | null {
  try {
    const buf = Buffer.from(sealed, "base64url");
    const d = createDecipheriv("aes-256-gcm", key(purpose), buf.subarray(0, 12));
    d.setAuthTag(buf.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString("utf8")) as T;
  } catch {
    return null;
  }
}
