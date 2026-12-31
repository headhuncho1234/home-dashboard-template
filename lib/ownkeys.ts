import { createHmac } from "node:crypto";

// Secrets made from DASH_ACCESS_KEY, so nobody has to invent or type more of them.
// HEALTH_WEBHOOK_SECRET still wins if it's set in Vercel.
export function healthSecret(): string | null {
  if (process.env.HEALTH_WEBHOOK_SECRET) return process.env.HEALTH_WEBHOOK_SECRET;
  const k = process.env.DASH_ACCESS_KEY;
  return k ? createHmac("sha256", k).update("health-webhook").digest("hex").slice(0, 40) : null;
}
