import { cookies } from "next/headers";
import { config } from "./config";

// What someone sets on the Setup screen. It's kept in this browser's cookies, so each screen
// has its own and nothing personal is stored on the server. Vercel settings, if any, are the fallback.
export const PREF = { name: "dash_name", tz: "dash_tz", cal: "dash_cal", album: "dash_album", setup: "dash_setup" } as const;

export type Prefs = { name: string; tz: string; calUrl?: string; albumUrl?: string; setupDone: boolean };

const validTz = (tz?: string) => {
  if (!tz) return false;
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; }
};
const httpsUrl = (v?: string) => {
  const u = v?.trim().replace(/^webcals?:\/\//i, "https://");
  return u && /^https:\/\/[^\s"'<>]+$/.test(u) && u.length < 1500 ? u : undefined;
};
const read = (v?: string) => { try { return v ? decodeURIComponent(v) : undefined; } catch { return undefined; } };

export async function getPrefs(): Promise<Prefs> {
  const c = await cookies();
  const name = read(c.get(PREF.name)?.value)?.trim().slice(0, 30);
  const tz = read(c.get(PREF.tz)?.value);
  return {
    name: name ?? config.name,
    tz: validTz(tz) ? tz! : config.timezone,
    calUrl: httpsUrl(read(c.get(PREF.cal)?.value)),
    albumUrl: httpsUrl(read(c.get(PREF.album)?.value)),
    setupDone: Boolean(c.get(PREF.setup)?.value) || Boolean(config.name),
  };
}
