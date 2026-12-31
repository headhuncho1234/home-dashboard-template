import { config } from "./config";
import { addDays, daysBetween, todayKey } from "./dates";
import { lockedReason, personalAllowed } from "./access";
import type { Result } from "./result";
import { sb, supabaseConfigured } from "./supabase";
import { week as plan } from "./workouts";

export type Logged = { name: string; start: string; day: string; minutes: number; kcal: number; miles: number; kind: "run" | "walk" | "strength" | "other" };
export type Week = { monday: string; items: Logged[]; sessions: number; minutes: number; kcal: number; runMi: number; walkMi: number; strength: number };
export type Avg = { label: string; sessions: number; minutes: number; kcal: number; runMi: number; walkMi: number; strength: number };
export type History = {
  weeks: Week[]; // newest first, every week since the first workout
  total: number;
  first?: string;
  thisWeek: Week;
  averages: Avg[]; // 4 weeks, 12 weeks, 1 year (full weeks before this one)
  plan: { runMiLo: number; runMiHi: number; strengthDays: number; optionalLifts: number; runs: number };
  hrv: { recent?: number; baseline?: number; series: number[]; last?: string };
  vo2: { latest?: number; on?: string; yearAgo?: number; series: number[]; months: { m: string; v: number }[] };
  weight?: { lb: number; on: string };
};

const kindOf = (name: string): Logged["kind"] =>
  /run/i.test(name) ? "run" : /walk|hik/i.test(name) ? "walk" : /strength|core|functional|hiit|high intensity/i.test(name) ? "strength" : "other";
export const mondayOf = (day: string) => {
  const d = new Date(`${day}T12:00:00Z`);
  return addDays(day, -((d.getUTCDay() + 6) % 7));
};
const r1 = (v: number) => Math.round(v * 10) / 10;

function rollup(monday: string, items: Logged[]): Week {
  return {
    monday, items,
    sessions: items.length,
    minutes: Math.round(items.reduce((a, w) => a + w.minutes, 0)),
    kcal: Math.round(items.reduce((a, w) => a + w.kcal, 0)),
    runMi: r1(items.filter((w) => w.kind === "run").reduce((a, w) => a + w.miles, 0)),
    walkMi: r1(items.filter((w) => w.kind === "walk").reduce((a, w) => a + w.miles, 0)),
    strength: items.filter((w) => w.kind === "strength").length,
  };
}

function average(label: string, weeks: Week[]): Avg {
  const n = Math.max(weeks.length, 1);
  const s = (f: (w: Week) => number) => r1(weeks.reduce((a, w) => a + f(w), 0) / n);
  return { label, sessions: s((w) => w.sessions), minutes: Math.round(s((w) => w.minutes)), kcal: Math.round(s((w) => w.kcal)), runMi: s((w) => w.runMi), walkMi: s((w) => w.walkMi), strength: s((w) => w.strength) };
}

export function planTotals() {
  let lo = 0, hi = 0, strengthDays = 0, optionalLifts = 0, runs = 0;
  for (const s of Object.values(plan)) {
    if (s.run) {
      runs++;
      const m = s.run.miles.match(/([\d.]+)(?:\s*[–-]\s*([\d.]+))?/);
      if (m) { lo += Number(m[1]); hi += Number(m[2] ?? m[1]); }
    }
    if (s.optional) optionalLifts++;
    else if (s.lifts?.length) strengthDays++;
  }
  return { runMiLo: lo, runMiHi: hi, strengthDays, optionalLifts, runs };
}

export async function getHistory(): Promise<Result<History>> {
  if (!personalAllowed) return { ok: false, reason: lockedReason };
  if (!supabaseConfigured) return { ok: false, reason: "Not connected yet" };
  try {
    const since = addDays(todayKey(), -730);
    const [wRes, dRes, vRes] = await Promise.all([
      sb("health_workouts?select=name,start_at,day,minutes,kcal,miles&order=start_at.desc&limit=5000"),
      sb(`health_daily?select=day,hrv_ms,vo2max,weight_lb&day=gte.${since}&order=day.asc&limit=1000`),
      sb("health_daily?select=day,vo2max&vo2max=not.is.null&order=day.asc&limit=5000"),
    ]);
    const vo2All: { day: string; vo2max: number }[] = vRes.ok ? await vRes.json() : [];
    if (!wRes.ok) return { ok: false, reason: `Storage answered ${wRes.status}` };
    const raw: { name: string; start_at: string; day: string; minutes: number | null; kcal: number | null; miles: number | null }[] = await wRes.json();
    const daily: { day: string; hrv_ms: number | null; vo2max: number | null; weight_lb: number | null }[] = dRes.ok ? await dRes.json() : [];
    if (!raw.length) return { ok: false, reason: "No workouts yet. Import your Health history first." };

    // The same session can be logged twice (import + daily sync, or Strong + another app saving an
    // "Other" copy). Treat workouts that start within 2 minutes with about the same length as one,
    // and keep the better-labelled one.
    const better = (a: typeof raw[number], b: typeof raw[number]) =>
      (a.name === "Other" ? 0 : 2) + (a.kcal ? 1 : 0) >= (b.name === "Other" ? 0 : 2) + (b.kcal ? 1 : 0) ? a : b;
    const sorted = [...raw].sort((a, b) => Date.parse(b.start_at) - Date.parse(a.start_at));
    const kept: typeof raw = [];
    for (const w of sorted) {
      const t = Date.parse(w.start_at);
      const m = Number(w.minutes ?? 0);
      const from = Math.max(0, kept.length - 6);
      const jj = kept.slice(from).findIndex((k) => Math.abs(Date.parse(k.start_at) - t) <= 180000 && Math.abs(Number(k.minutes ?? 0) - m) <= Math.max(2, m * 0.1));
      const j = jj < 0 ? -1 : from + jj;
      if (j >= 0) kept[j] = better(kept[j], w);
      else kept.push(w);
    }
    const logged: Logged[] = kept.map((w) => ({
      name: w.name, start: w.start_at,
      day: new Date(w.start_at).toLocaleDateString("en-CA", { timeZone: config.timezone }),
      minutes: Math.round(Number(w.minutes ?? 0)), kcal: Math.round(Number(w.kcal ?? 0)), miles: Number(w.miles ?? 0), kind: kindOf(w.name),
    }));

    const today = todayKey();
    const thisMonday = mondayOf(today);
    const byWeek = new Map<string, Logged[]>();
    for (const w of logged) {
      const k = mondayOf(w.day);
      (byWeek.get(k) ?? byWeek.set(k, []).get(k)!).push(w);
    }
    const first = logged.at(-1)?.day;
    const weeks: Week[] = [];
    if (first) for (let m = thisMonday; m >= mondayOf(first); m = addDays(m, -7)) weeks.push(rollup(m, byWeek.get(m) ?? []));
    const past = weeks.slice(1);

    const hrvRows = daily.filter((d) => d.hrv_ms);
    const lastDay = hrvRows.at(-1)?.day;
    const hrvIn = (days: number, endOffset = 0) =>
      lastDay ? hrvRows.filter((d) => { const ago = daysBetween(d.day, lastDay); return ago >= endOffset && ago < days; }).map((d) => Number(d.hrv_ms)) : [];
    const mean = (a: number[]) => (a.length ? r1(a.reduce((x, y) => x + y, 0) / a.length) : undefined);

    const vo2Rows = vo2All.length ? vo2All : daily.filter((d) => d.vo2max);
    const latestVo2 = vo2Rows.at(-1);
    const yearAgo = latestVo2 ? [...vo2Rows].reverse().find((d) => daysBetween(d.day, latestVo2.day) >= 330) : undefined;
    // One point per month for the trend line.
    const months = new Map<string, number[]>();
    for (const d of vo2Rows) (months.get(d.day.slice(0, 7)) ?? months.set(d.day.slice(0, 7), []).get(d.day.slice(0, 7))!).push(Number(d.vo2max));

    const w = [...daily].reverse().find((d) => d.weight_lb);
    return {
      ok: true,
      data: {
        weeks,
        total: logged.length,
        first,
        thisWeek: weeks[0] ?? rollup(thisMonday, []),
        averages: [average("Last 4 weeks", past.slice(0, 4)), average("Last 12 weeks", past.slice(0, 12)), average("Last year", past.slice(0, 52))],
        plan: planTotals(),
        hrv: { recent: mean(hrvIn(7)), baseline: mean(hrvIn(60, 7)), series: hrvRows.slice(-30).map((d) => Number(d.hrv_ms)), last: lastDay },
        vo2: { latest: latestVo2 ? Number(latestVo2.vo2max) : undefined, on: latestVo2?.day, yearAgo: yearAgo ? Number(yearAgo.vo2max) : undefined, series: [...months.values()].map((a) => r1(a.reduce((x, y) => x + y, 0) / a.length)), months: [...months].map(([m, a]) => ({ m, v: r1(a.reduce((x, y) => x + y, 0) / a.length) })) },
        weight: w ? { lb: Number(w.weight_lb), on: w.day } : undefined,
      },
    };
  } catch {
    return { ok: false, reason: "Couldn't reach storage" };
  }
}
