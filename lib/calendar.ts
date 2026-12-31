import ical, { type VEvent } from "node-ical";
import { config } from "./config";
import { addDays, todayKey } from "./dates";
import { lockedReason, personalAllowed } from "./access";
import { fetchWithTimeout, type Result } from "./result";

export type CalEvent = { title: string; day: string; start?: string; ts: number; allDay: boolean; location?: string; tag?: "extra" };

// A private ICS feed from your phone's calendar, e.g. an iCloud calendar shared as a public link.
// webcal:// links work too. EXTRA_ICS_URL adds a second calendar (e.g. school), tagged with EXTRA_ICS_LABEL.
const https = (u?: string) => u?.trim().replace(/^webcals?:\/\//i, "https://") || undefined;
const feed = https(process.env.CALENDAR_ICS_URL);
const extraFeed = https(process.env.EXTRA_ICS_URL);


// own: a calendar link from this screen's Setup (its own cookie), shown without the access key.
// The Vercel settings CALENDAR_ICS_URL and EXTRA_ICS_URL are used once DASH_ACCESS_KEY locks the dashboard.
export async function getCalendar(days = 7, opts: { own?: string; tz?: string } = {}): Promise<Result<CalEvent[]>> {
  const tz = opts.tz || config.timezone;
  const feeds = [opts.own ? { url: opts.own } : personalAllowed && feed ? { url: feed } : null, personalAllowed && extraFeed ? { url: extraFeed, tag: "extra" as const } : null].filter(Boolean) as { url: string; tag?: "extra" }[];
  if (!feeds.length && !personalAllowed && (feed || extraFeed)) return { ok: false, reason: lockedReason };
  if (!feeds.length) return { ok: false, reason: "Not connected yet" };
  const results = await Promise.all(feeds.map((f) => readFeed(f.url, days, tz, f.tag)));
  const good = results.filter((r): r is { ok: true; data: CalEvent[] } => r.ok);
  if (!good.length) return results[0];
  const out = good.flatMap((r) => r.data);
  out.sort((a, b) => a.day.localeCompare(b.day) || a.ts - b.ts);
  return { ok: true, data: out };
}

async function readFeed(url: string, days: number, tz: string, tag?: "extra"): Promise<Result<CalEvent[]>> {
  const dayOf = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: tz });
  const timeOf = (d: Date) => d.toLocaleTimeString("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" });
  try {
    const res = await fetchWithTimeout(url, { redirect: "follow", headers: { accept: "text/calendar, */*" }, next: { revalidate: 300 } });
    if (!res.ok) return { ok: false, reason: `Calendar answered ${res.status}` };
    const data = ical.sync.parseICS(await res.text());
    const from = new Date(`${todayKey(new Date(), tz)}T00:00:00`);
    from.setHours(from.getHours() - 14);
    const to = new Date(from.getTime() + (days + 1) * 864e5);
    const today = todayKey(new Date(), tz);
    const last = addDays(today, days - 1);
    const out: CalEvent[] = [];

    for (const ev of Object.values(data)) {
      if (!ev || ev.type !== "VEVENT") continue;
      const e = ev as VEvent;
      const allDay = (e.start as any)?.dateOnly === true || e.datetype === "date";
      const push = (s: Date) => {
        const day = allDay ? s.toISOString().slice(0, 10) : dayOf(s);
        if (day < today || day > last) return;
        out.push({
          title: String((e.summary as any)?.val ?? e.summary ?? "Event"),
          day,
          start: allDay ? undefined : timeOf(s),
          ts: allDay ? 0 : s.getTime(),
          allDay,
          location: e.location ? String((e.location as any)?.val ?? e.location) : undefined,
          tag,
        });
      };
      if (e.rrule) {
        const ex = new Set(Object.keys(e.exdate ?? {}).map((k) => k.slice(0, 10)));
        for (const s of e.rrule.between(from, to, true)) {
          if (!ex.has(s.toISOString().slice(0, 10))) push(s);
        }
      } else if (e.start) {
        push(new Date(e.start as unknown as Date));
      }
    }
    out.sort((a, b) => a.day.localeCompare(b.day) || a.ts - b.ts);
    return { ok: true, data: out };
  } catch {
    return { ok: false, reason: "Couldn't read the calendar feed" };
  }
}
