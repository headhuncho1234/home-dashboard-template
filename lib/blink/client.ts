import { getSecret, setSecret } from "../secrets";
import { refresh, type Tokens } from "./oauth";

// Reads Blink cameras with the tokens saved by the /blink sign-in page.
// Snapshots only: Blink's live view is a proprietary stream a web page can't play.

export type BlinkSaved = {
  refresh_token: string;
  hardware_id: string;
  access_token?: string;
  expires_at?: number;
  host?: string; // e.g. rest-u011.immedia-semi.com
  account_id?: number;
};

export type BlinkCamera = {
  id: number;
  name: string;
  network_id: number;
  kind: "camera" | "mini" | "doorbell";
  thumb: string | null; // path on the Blink host
  online: boolean;
  battery?: string;
};

export type BlinkState =
  | { state: "off" }
  | { state: "error"; reason: string }
  | { state: "ok"; cameras: BlinkCamera[]; armed: Record<number, boolean>; networks: { id: number; name: string; armed: boolean }[]; clips: BlinkClip[] };

const TOKEN_UA = "27.0ANDROID_28373244";

export async function saveTokens(tokens: Tokens, hardwareId: string, prev?: BlinkSaved) {
  const saved: BlinkSaved = {
    ...prev,
    hardware_id: hardwareId,
    refresh_token: tokens.refresh_token || prev?.refresh_token || "",
    access_token: tokens.access_token,
    expires_at: Date.now() + (tokens.expires_in ?? 3600) * 1000 - 60_000,
  };
  if (!saved.host || !saved.account_id) {
    const res = await fetch("https://rest-prod.immedia-semi.com/api/v1/users/tier_info", {
      cache: "no-store",
      headers: { authorization: `Bearer ${saved.access_token}`, "user-agent": TOKEN_UA },
    });
    if (res.ok) {
      const t = await res.json();
      saved.host = `rest-${t.tier}.immedia-semi.com`;
      saved.account_id = t.account_id;
    }
  }
  await setSecret("blink", saved);
  return saved;
}

export async function session(): Promise<BlinkSaved | null> {
  const saved = await getSecret<BlinkSaved>("blink");
  if (!saved?.refresh_token) return null;
  if (saved.access_token && saved.expires_at && saved.expires_at > Date.now() && saved.host && saved.account_id) return saved;
  const tokens = await refresh(saved.refresh_token, saved.hardware_id);
  if (!tokens?.access_token) return null;
  return saveTokens(tokens, saved.hardware_id, saved);
}

export async function blinkFetch(s: BlinkSaved, path: string, init: RequestInit = {}) {
  return fetch(`https://${s.host}${path}`, {
    ...init,
    cache: "no-store",
    headers: { authorization: `Bearer ${s.access_token}`, "user-agent": TOKEN_UA, "content-type": "application/json", ...(init.headers || {}) },
  });
}

function thumbPath(s: BlinkSaved, kind: BlinkCamera["kind"], net: number, id: number, raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const str = String(raw);
  if (/^\d+$/.test(str)) {
    const product = kind === "mini" ? "owl" : kind === "doorbell" ? "doorbell" : "camera";
    return `/api/v3/media/accounts/${s.account_id}/networks/${net}/${product}/${id}/thumbnail/thumbnail.jpg?ts=${str}&ext=`;
  }
  if (str.includes("?ts=") || str.endsWith("&ext=")) return str;
  return `${str}.jpg`;
}

export async function getBlink(): Promise<BlinkState> {
  let s: BlinkSaved | null;
  try {
    s = await session();
  } catch (e) {
    return { state: "error", reason: (e as Error).message };
  }
  if (!s) return { state: "off" };
  const res = await blinkFetch(s, `/api/v3/accounts/${s.account_id}/homescreen`);
  if (res.status === 401) return { state: "error", reason: "Blink signed you out. Sign in again on the Blink page" };
  if (!res.ok) return { state: "error", reason: `Blink answered ${res.status}` };
  const h = await res.json();
  const cameras: BlinkCamera[] = [];
  const add = (list: any[] | undefined, kind: BlinkCamera["kind"]) => {
    for (const c of list ?? []) {
      cameras.push({
        id: c.id,
        name: c.name,
        network_id: c.network_id,
        kind,
        thumb: thumbPath(s!, kind, c.network_id, c.id, c.thumbnail),
        online: kind === "camera" ? c.status !== "offline" : c.enabled !== false && c.status !== "offline",
        battery: c.battery,
      });
    }
  };
  add(h.cameras, "camera");
  add(h.owls, "mini");
  add(h.doorbells, "doorbell");
  const networks = (h.networks ?? []).map((n: any) => ({ id: n.id, name: n.name, armed: Boolean(n.armed) }));
  const armed: Record<number, boolean> = Object.fromEntries(networks.map((n: any) => [n.id, n.armed]));
  const clips = await recentClips(s).catch(() => []);
  return { state: "ok", cameras, armed, networks, clips };
}

export function snapPath(s: BlinkSaved, kind: BlinkCamera["kind"], net: number, id: number) {
  if (kind === "mini") return `/api/v1/accounts/${s.account_id}/networks/${net}/owls/${id}/thumbnail`;
  if (kind === "doorbell") return `/api/v1/accounts/${s.account_id}/networks/${net}/doorbells/${id}/thumbnail`;
  return `/network/${net}/camera/${id}/thumbnail`;
}

export type BlinkClip = { id: number; camera: string; at: string; media: string; thumb: string | null };

// Motion clips from the last day, newest first (Blink's media list).
export async function recentClips(s: BlinkSaved, hours = 24, max = 24): Promise<BlinkClip[]> {
  const since = new Date(Date.now() - hours * 3600_000).toISOString().replace(/\.\d+Z$/, "+0000");
  const res = await blinkFetch(s, `/api/v4/accounts/${s.account_id}/media?start_time=${encodeURIComponent(since)}`, { method: "POST" });
  if (!res.ok) return [];
  const j = await res.json().catch(() => null);
  const strip = (u?: string) => (u ? u.replace(/^https?:\/\/[^/]+/, "") : null);
  return ((j?.media ?? []) as any[])
    .filter((m) => m.media && !m.deleted)
    .map((m) => ({ id: m.id, camera: m.device_name, at: m.created_at, media: strip(m.media)!, thumb: strip(m.thumbnail) }))
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .slice(0, max);
}
