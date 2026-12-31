import { sb } from "./supabase";

// The daily Health Auto Export posts also feed the long-term tables, so history keeps growing
// without another import: workouts into health_workouts, HRV and VO2 max into health_daily.
const toDate = (s: string) => new Date(String(s).replace(" ", "T").replace(/ ([+-])(\d{2})(\d{2})$/, "$1$2:$3"));
const num = (v: any): number | undefined => {
  const n = typeof v === "object" && v !== null ? Number(v.qty) : Number(v);
  return Number.isFinite(n) ? n : undefined;
};

export async function mirrorPayload(payload: any) {
  const data = payload?.data ?? {};
  const workouts = (Array.isArray(data.workouts) ? data.workouts : []).flatMap((w: any) => {
    const start = w?.start ? toDate(w.start) : null;
    if (!start || !Number.isFinite(start.getTime())) return [];
    const secs = num(w.duration);
    const e = w.activeEnergyBurned ?? w.activeEnergy;
    const kcalRaw = num(e);
    const dist = w.distance ?? w.walkingAndRunningDistance;
    const d = num(dist);
    const du = String(dist?.units ?? "mi");
    return [{
      id: `hae|${w.id ?? w.start}`,
      name: String(w.name ?? "Workout").slice(0, 80),
      start_at: start.toISOString(),
      day: String(w.start).slice(0, 10),
      minutes: secs === undefined ? null : Math.round((secs > 300 ? secs / 60 : secs) * 10) / 10,
      kcal: kcalRaw === undefined ? null : Math.round(/kj/i.test(String(e?.units ?? "")) ? kcalRaw / 4.184 : kcalRaw),
      miles: d === undefined ? null : Math.round((/km/i.test(du) ? d * 0.621371 : /^m$/i.test(du) ? d / 1609.34 : d) * 100) / 100,
      source: w.source ? String(w.source).slice(0, 60) : null,
      updated_at: new Date().toISOString(),
    }];
  });

  const metrics: any[] = Array.isArray(data.metrics) ? data.metrics : [];
  const daily = new Map<string, { hrv?: { s: number; n: number }; vo2?: number }>();
  for (const m of metrics) {
    const name = String(m?.name ?? "");
    const kind = /heart_rate_variability/.test(name) ? "hrv" : /vo2_?max/i.test(name) ? "vo2" : null;
    if (!kind) continue;
    for (const p of m.data ?? []) {
      const v = num(p);
      if (v === undefined || !p.date) continue;
      const day = String(p.date).slice(0, 10);
      const row = daily.get(day) ?? {};
      if (kind === "hrv") row.hrv = { s: (row.hrv?.s ?? 0) + v, n: (row.hrv?.n ?? 0) + 1 };
      else row.vo2 = v;
      daily.set(day, row);
    }
  }
  const hrvRows = [...daily].filter(([, r]) => r.hrv).map(([day, r]) => ({ day, hrv_ms: Math.round((r.hrv!.s / r.hrv!.n) * 10) / 10 }));
  const vo2Rows = [...daily].filter(([, r]) => r.vo2 !== undefined).map(([day, r]) => ({ day, vo2max: Math.round(r.vo2! * 10) / 10 }));

  const put = (table: string, conflict: string, rows: unknown[]) =>
    rows.length ? sb(`${table}?on_conflict=${conflict}`, { method: "POST", headers: { prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(rows) }) : null;
  await Promise.all([put("health_workouts", "id", workouts), put("health_daily", "day", hrvRows), put("health_daily", "day", vo2Rows)]);
}
