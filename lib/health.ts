import { config } from "./config";
import { lockedReason, personalAllowed } from "./access";
import type { Result } from "./result";
import { sb, supabaseConfigured } from "./supabase";

// Health Auto Export posts JSON shaped like { data: { metrics: [...], workouts: [...] } }.
// The parser below is deliberately forgiving about field names, because the
// exact shape depends on the app's export version. Check it against your first real export.

export type Health = {
  sleep?: { date: string; hours: number; deep?: number; rem?: number };
  weight?: { date: string; lb: number; previousLb?: number };
  goalLb: number | null;
  workoutsToday: { name: string; minutes: number; kcal?: number }[];
  // Last 14 days of workouts (Strong, Apple Watch and others write them to Apple Health).
  workoutsRecent: WorkoutLog[];
  sleepWeek: { day: string; hours: number }[];
  weightTrend: { day: string; lb: number }[];
  receivedAt: string;
};

export type WorkoutLog = { name: string; day: string; start: string; minutes: number; kcal?: number; source?: string };
type Exported = { data?: { metrics?: any[]; workouts?: any[] } };

const toDate = (s: string) => new Date(String(s).replace(" ", "T").replace(/ ([+-]\d{4})$/, "$1"));
const num = (v: any): number | undefined => {
  const n = typeof v === "object" && v !== null ? Number(v.qty) : Number(v);
  return Number.isFinite(n) ? n : undefined;
};

export function summarize(payloads: Exported[], receivedAt: string, now = new Date()): Health {
  const metrics = payloads.flatMap((p) => p.data?.metrics ?? []);
  const workouts = payloads.flatMap((p) => p.data?.workouts ?? []);

  const points = (re: RegExp) =>
    metrics
      .filter((m) => re.test(String(m?.name ?? "")))
      .flatMap((m) => (m.data ?? []).map((d: any) => ({ ...d, units: m.units })))
      .filter((d: any) => d.date)
      .sort((a: any, b: any) => toDate(b.date).getTime() - toDate(a.date).getTime());

  const s = points(/sleep/i)[0];
  const sleepHours = s ? num(s.asleep) ?? num(s.totalSleep) ?? num(s.qty) : undefined;

  const w = points(/weight|body_mass/i);
  const toLb = (d: any) => {
    const v = num(d.qty);
    if (v === undefined) return undefined;
    return /kg/i.test(String(d.units ?? "")) ? v * 2.20462 : v;
  };
  const latest = w[0];
  const latestLb = latest ? toLb(latest) : undefined;
  const latestDay = latest ? toDate(latest.date).toDateString() : "";
  const prev = w.find((d: any) => toDate(d.date).toDateString() !== latestDay);

  const todayKey = now.toLocaleDateString("en-CA", { timeZone: config.timezone });
  const dayOf = (d: string) => toDate(d).toLocaleDateString("en-CA", { timeZone: config.timezone });
  const kcalOf = (wk: any) => {
    const e = wk.activeEnergyBurned ?? wk.activeEnergy;
    const v = num(e);
    if (v === undefined) return undefined;
    return Math.round(/kj/i.test(String(e?.units ?? "")) ? v / 4.184 : v);
  };
  // Each automation run can resend the same workout, so keep one per id (or name + start).
  const seenWk = new Set<string>();
  const cutoff = now.getTime() - 14 * 86400000;
  const workoutsRecent: WorkoutLog[] = workouts
    .filter((wk: any) => wk?.start && Number.isFinite(toDate(wk.start).getTime()))
    .filter((wk: any) => {
      const k = String(wk.id ?? `${wk.name}|${wk.start}`);
      if (seenWk.has(k)) return false;
      seenWk.add(k);
      return true;
    })
    .map((wk: any) => {
      const secs = num(wk.duration) ?? 0;
      const src = String(wk.sourceName ?? wk.source ?? "").trim();
      return {
        name: String(wk.name ?? "Workout"),
        day: dayOf(wk.start),
        start: String(wk.start),
        minutes: Math.round(secs > 300 ? secs / 60 : secs),
        kcal: kcalOf(wk),
        source: src || undefined,
      };
    })
    .filter((w) => toDate(w.start).getTime() >= cutoff)
    .sort((a, b) => toDate(b.start).getTime() - toDate(a.start).getTime())
    .slice(0, 20);
  const workoutsToday = workoutsRecent.filter((w) => w.day === todayKey).map(({ name, minutes, kcal }) => ({ name, minutes, kcal }));

  const dayKey = (d: string) => toDate(d).toLocaleDateString("en-CA", { timeZone: config.timezone });
  const byDay = <T,>(rows: T[], key: (r: T) => string) => {
    const seen = new Map<string, T>();
    for (const r of rows) if (!seen.has(key(r))) seen.set(key(r), r);
    return [...seen.values()];
  };
  const sleepWeek = byDay(points(/sleep/i), (d: any) => dayKey(d.date))
    .slice(0, 7)
    .map((d: any) => ({ day: dayKey(d.date), hours: num(d.asleep) ?? num(d.totalSleep) ?? num(d.qty) ?? 0 }))
    .reverse();
  const weightTrend = byDay(w, (d: any) => dayKey(d.date))
    .slice(0, 30)
    .map((d: any) => ({ day: dayKey(d.date), lb: toLb(d) ?? 0 }))
    .filter((d) => d.lb > 0)
    .reverse();

  return {
    sleepWeek,
    weightTrend,
    sleep:
      s && sleepHours !== undefined
        ? { date: s.date, hours: sleepHours, deep: num(s.deep), rem: num(s.rem) }
        : undefined,
    weight:
      latest && latestLb !== undefined
        ? { date: latest.date, lb: latestLb, previousLb: prev ? toLb(prev) : undefined }
        : undefined,
    goalLb: config.goalWeightLb,
    workoutsToday,
    workoutsRecent,
    receivedAt,
  };
}

type DailyDb = { day: string; sleep_hours: number | null; deep_hours: number | null; rem_hours: number | null; weight_lb: number | null };
type WorkoutDb = { name: string; start_at: string; day: string; minutes: number | null; kcal: number | null; source: string | null };

// History loaded once from the Apple Health export (/import) fills in what the daily sync doesn't have.
export function mergeHistory(h: Health, daily: DailyDb[], logged: WorkoutDb[], now = new Date()): Health {
  const sleepBy = new Map(h.sleepWeek.map((d) => [d.day, d.hours]));
  for (const d of daily) if (d.sleep_hours && !sleepBy.has(d.day)) sleepBy.set(d.day, Number(d.sleep_hours));
  const sleepWeek = [...sleepBy.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-7).map(([day, hours]) => ({ day, hours }));
  const weightBy = new Map(h.weightTrend.map((d) => [d.day, d.lb]));
  for (const d of daily) if (d.weight_lb && !weightBy.has(d.day)) weightBy.set(d.day, Number(d.weight_lb));
  const weightTrend = [...weightBy.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-30).map(([day, lb]) => ({ day, lb }));

  let weight = h.weight;
  const lastW = weightTrend[weightTrend.length - 1];
  if (lastW && (!weight || lastW.day > weight.date.slice(0, 10))) {
    const prevW = weightTrend[weightTrend.length - 2];
    weight = { date: lastW.day, lb: lastW.lb, previousLb: prevW?.lb };
  }
  let sleep = h.sleep;
  const lastS = daily.find((d) => d.sleep_hours);
  if (lastS && (!sleep || lastS.day > sleep.date.slice(0, 10))) {
    sleep = { date: lastS.day, hours: Number(lastS.sleep_hours), deep: lastS.deep_hours ?? undefined, rem: lastS.rem_hours ?? undefined };
  }

  // Same workout from both sources: match on start time to the minute.
  const minute = (s: string) => Math.round(toDate(s).getTime() / 60000);
  const have = new Set(h.workoutsRecent.map((w) => minute(w.start)));
  const extra: WorkoutLog[] = logged
    .filter((w) => !have.has(minute(w.start_at)))
    .map((w) => ({ name: w.name, day: w.day, start: w.start_at, minutes: Math.round(Number(w.minutes ?? 0)), kcal: w.kcal ?? undefined, source: w.source ?? undefined }));
  const workoutsRecent = [...h.workoutsRecent, ...extra].sort((a, b) => toDate(b.start).getTime() - toDate(a.start).getTime()).slice(0, 20);
  const todayKey = now.toLocaleDateString("en-CA", { timeZone: config.timezone });
  const workoutsToday = workoutsRecent.filter((w) => w.day === todayKey).map(({ name, minutes, kcal }) => ({ name, minutes, kcal }));
  return { ...h, sleepWeek, weightTrend, weight, sleep, workoutsRecent, workoutsToday };
}

const emptyHealth = (): Health => ({ goalLb: config.goalWeightLb, workoutsToday: [], workoutsRecent: [], sleepWeek: [], weightTrend: [], receivedAt: new Date().toISOString() });

export async function getHealth(): Promise<Result<Health>> {
  if (!personalAllowed) return { ok: false, reason: lockedReason };
  if (!supabaseConfigured) return { ok: false, reason: "Not connected yet" };
  try {
    const since = new Date(Date.now() - 14 * 86400000).toISOString();
    const [res, dRes, wRes] = await Promise.all([
      sb("health_exports?select=received_at,payload&order=received_at.desc&limit=40"),
      sb("health_daily?select=day,sleep_hours,deep_hours,rem_hours,weight_lb&order=day.desc&limit=60"),
      sb(`health_workouts?select=name,start_at,day,minutes,kcal,source&start_at=gte.${encodeURIComponent(since)}&order=start_at.desc&limit=40`),
    ]);
    if (!res.ok) return { ok: false, reason: `Storage answered ${res.status}` };
    const rows: { received_at: string; payload: Exported }[] = await res.json();
    const daily: DailyDb[] = dRes.ok ? await dRes.json() : [];
    const logged: WorkoutDb[] = wRes.ok ? await wRes.json() : [];
    if (!rows.length && !daily.length) return { ok: false, reason: "Waiting for the first export" };
    const base = rows.length ? summarize(rows.map((r) => r.payload), rows[0].received_at) : emptyHealth();
    return { ok: true, data: mergeHistory(base, daily, logged) };
  } catch {
    return { ok: false, reason: "Couldn't reach storage" };
  }
}

// Apple Health's long workout names, shortened for the cards.
export function workoutLabel(name: string) {
  if (/strength training/i.test(name)) return "Strength";
  if (/high intensity interval/i.test(name)) return "HIIT";
  if (/functional/i.test(name)) return "Functional training";
  return name.replace(/^Outdoor |^Indoor /, "");
}
