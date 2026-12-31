// Supabase server keys come in two kinds: legacy service_role JWTs ("eyJ...") and
// new secret keys ("sb_secret_..."). Only JWTs may go in the Authorization header;
// a new key there makes Supabase answer 401. Both work in the apikey header.
export const cleanKey = (k?: string) => (k ?? "").trim().replace(/^["']|["']$/g, "");

export function supaHeaders(k: string): Record<string, string> {
  return k.startsWith("eyJ") ? { apikey: k, authorization: `Bearer ${k}` } : { apikey: k };
}

// Names the kind of key without showing it, to explain a 401.
export function keyKind(k: string): "secret" | "public" | "unknown" {
  if (k.startsWith("sb_secret_")) return "secret";
  if (k.startsWith("sb_publishable_")) return "public";
  if (k.startsWith("eyJ")) {
    try {
      const role = JSON.parse(Buffer.from(k.split(".")[1], "base64url").toString()).role;
      return role === "service_role" ? "secret" : role === "anon" ? "public" : "unknown";
    } catch { return "unknown"; }
  }
  return "unknown";
}

export function authHint(status: number, k: string) {
  if (status !== 401 && status !== 403) return "";
  const kind = keyKind(k);
  if (kind === "public") return ": that's the public (anon) key, use the secret (service_role) key";
  if (kind === "unknown") return ": the key doesn't look like a Supabase secret key";
  return ": Supabase rejected the secret key, check it's from this project";
}

// Accepts the project URL with or without a trailing slash or /rest/v1.
export const cleanUrl = (u?: string) => (u ?? "").trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
