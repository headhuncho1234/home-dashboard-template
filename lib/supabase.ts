import { cleanKey, cleanUrl, supaHeaders } from "./supakey";
// Minimal Supabase REST client for the server. No SDK needed.
const url = cleanUrl(process.env.SUPABASE_URL);
// SUPABASE_SECRET_KEY is the name Vercel's Supabase integration uses.
const key = cleanKey(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY);

export const supabaseConfigured = Boolean(url && key);

export async function sb(path: string, init: RequestInit = {}) {
  if (!url || !key) throw new Error("Supabase is not configured");
  return fetch(`${url}/rest/v1/${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      ...supaHeaders(key),
      "content-type": "application/json",
      ...(init.headers || {}),
    },
  });
}
