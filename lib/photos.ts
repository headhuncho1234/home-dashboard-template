import { lockedReason, personalAllowed } from "./access";
import type { Result } from "./result";

// Photo of the day from an iCloud Shared Album with "Public Website" turned on.
// ICLOUD_ALBUM_URL is the album's share link (https://www.icloud.com/sharedalbum/#B0...).
// This uses the same JSON calls as Apple's public album page. Apple doesn't document them,
// so the card falls back to its empty state if they change.
const envLink = process.env.ICLOUD_ALBUM_URL;

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
function partition(token: string) {
  const t = token.charAt(0) === "A" ? token.slice(1, 2) : token.slice(1, 3);
  let n = 0;
  for (const c of t) n = n * 62 + BASE62.indexOf(c);
  return String(n).padStart(2, "0");
}

async function call(host: string, token: string, path: string, body: object) {
  return fetch(`https://${host}/${token}/sharedstreams/${path}`, {
    method: "POST",
    headers: { "content-type": "text/plain" },
    body: JSON.stringify(body),
    next: { revalidate: 3600 },
  });
}

export type Photo = { url: string; caption?: string; date?: string; count: number };

// albumUrl comes from this screen's Setup (its own cookie), so it shows without the access key.
// The Vercel setting ICLOUD_ALBUM_URL is only used once the dashboard is locked with DASH_ACCESS_KEY.
export async function getPhotoOfTheDay(dayKey: string, albumUrl?: string): Promise<Result<Photo>> {
  const link = albumUrl || (personalAllowed ? envLink : undefined);
  if (!link) return { ok: false, reason: personalAllowed || !envLink ? "Not connected yet" : lockedReason };
  const token = link.split("#")[1]?.split(";")[0];
  if (!token) return { ok: false, reason: "Not connected yet" };
  try {
    let host = `p${partition(token)}-sharedstreams.icloud.com`;
    let res = await call(host, token, "webstream", { streamCtag: null });
    if (res.status === 330) {
      const j = await res.json();
      host = j["X-Apple-MMe-Host"] ?? host;
      res = await call(host, token, "webstream", { streamCtag: null });
    }
    if (!res.ok) return { ok: false, reason: `iCloud answered ${res.status}` };
    const stream = await res.json();
    const photos: any[] = (stream.photos ?? []).filter((p: any) => p.mediaAssetType !== "video");
    if (!photos.length) return { ok: false, reason: "The album has no photos yet" };

    // A different photo each day, the same one all day.
    const seed = Math.floor(Date.parse(`${dayKey}T12:00:00Z`) / 864e5);
    const pick = photos[seed % photos.length];
    const sizes = Object.values(pick.derivatives ?? {}) as any[];
    const best = sizes
      .filter((d) => Number(d.width) <= 2048)
      .sort((a, b) => Number(b.width) - Number(a.width))[0] ?? sizes[0];
    if (!best) return { ok: false, reason: "Couldn't read the photo" };

    const urls = await call(host, token, "webasseturls", { photoGuids: [pick.photoGuid] });
    if (!urls.ok) return { ok: false, reason: `iCloud answered ${urls.status}` };
    const u = await urls.json();
    const item = u.items?.[best.checksum];
    const loc = item && u.locations?.[item.url_location];
    if (!item || !loc) return { ok: false, reason: "Couldn't read the photo" };
    return {
      ok: true,
      data: {
        url: `${loc.scheme}://${loc.hosts[0]}${item.url_path}`,
        caption: pick.caption || undefined,
        date: pick.dateCreated || undefined,
        count: photos.length,
      },
    };
  } catch {
    return { ok: false, reason: "Couldn't reach iCloud" };
  }
}
