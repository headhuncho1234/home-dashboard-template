// Streaming summariser for Apple Health's export.xml. Runs in the browser on the /import page:
// feed it text chunks in order, then call finish() for one row per day plus every workout.

export type DailyRow = {
  day: string; sleep_hours?: number; deep_hours?: number; rem_hours?: number; steps?: number; active_kcal?: number;
  resting_hr?: number; avg_hr?: number; weight_lb?: number; hrv_ms?: number; vo2max?: number; walk_run_miles?: number;
};
export type WorkoutRow = { id: string; name: string; start_at: string; day: string; minutes?: number; kcal?: number; miles?: number; source?: string };

const attr = (tag: string, name: string) => {
  const i = tag.indexOf(` ${name}="`);
  if (i < 0) return undefined;
  const from = i + name.length + 3;
  const to = tag.indexOf('"', from);
  return to < 0 ? undefined : tag.slice(from, to).replace(/&amp;/g, "&").replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
};
// "2026-12-29 07:12:33 -0500" -> Date
const when = (s?: string) => (s ? new Date(s.replace(" ", "T").replace(/ ([+-])(\d{2})(\d{2})$/, "$1$2:$3")) : new Date(NaN));
const kcal = (v: number, unit?: string) => (/kj/i.test(unit ?? "") ? v / 4.184 : v);
const miles = (v: number, unit?: string) => (/^km$/i.test(unit ?? "") ? v * 0.621371 : /^m$/i.test(unit ?? "") ? v / 1609.34 : v);
const humanize = (t: string) => t.replace(/^HKWorkoutActivityType/, "").replace(/([a-z])([A-Z])/g, "$1 $2");

export class HealthSummariser {
  private buf = "";
  private perSource = new Map<string, number>(); // `${metric}|${day}|${source}` -> sum
  private avg = new Map<string, { sum: number; n: number }>(); // `${metric}|${day}`
  private weight = new Map<string, { t: number; lb: number }>();
  private vo2 = new Map<string, number>();
  private workouts: WorkoutRow[] = [];
  private cur: (WorkoutRow & { statKcal?: number; statMiles?: number }) | null = null;
  records = 0;

  push(text: string) {
    this.buf += text;
    let pos = 0;
    for (;;) {
      const lt = this.buf.indexOf("<", pos);
      if (lt < 0) { pos = this.buf.length; break; }
      const gt = this.buf.indexOf(">", lt);
      if (gt < 0) { pos = lt; break; }
      this.tag(this.buf.slice(lt, gt + 1));
      pos = gt + 1;
    }
    this.buf = this.buf.slice(pos);
  }

  private add(map: Map<string, number>, key: string, v: number) {
    map.set(key, (map.get(key) ?? 0) + v);
  }

  private tag(t: string) {
    if (t.startsWith("<Record ")) return this.record(t);
    if (t.startsWith("<Workout ")) return this.workoutStart(t);
    if (t.startsWith("<WorkoutStatistics ") && this.cur) {
      const type = attr(t, "type") ?? "";
      const sum = Number(attr(t, "sum"));
      if (!Number.isFinite(sum)) return;
      if (type.endsWith("ActiveEnergyBurned")) this.cur.statKcal = kcal(sum, attr(t, "unit"));
      else if (/Distance(WalkingRunning|Cycling|Swimming)$/.test(type)) this.cur.statMiles = miles(sum, attr(t, "unit"));
      return;
    }
    if (t.startsWith("</Workout") && this.cur) return this.workoutEnd();
  }

  private record(t: string) {
    const type = attr(t, "type");
    if (!type) return;
    const metric =
      type === "HKQuantityTypeIdentifierStepCount" ? "steps"
      : type === "HKQuantityTypeIdentifierActiveEnergyBurned" ? "kcal"
      : type === "HKQuantityTypeIdentifierRestingHeartRate" ? "rhr"
      : type === "HKQuantityTypeIdentifierHeartRate" ? "hr"
      : type === "HKQuantityTypeIdentifierBodyMass" ? "weight"
      : type === "HKQuantityTypeIdentifierHeartRateVariabilitySDNN" ? "hrv"
      : type === "HKQuantityTypeIdentifierVO2Max" ? "vo2"
      : type === "HKQuantityTypeIdentifierDistanceWalkingRunning" ? "dist"
      : type === "HKCategoryTypeIdentifierSleepAnalysis" ? "sleep"
      : null;
    if (!metric) return;
    this.records++;
    const start = attr(t, "startDate");
    const end = attr(t, "endDate");
    const raw = attr(t, "value") ?? "";
    const src = attr(t, "sourceName") ?? "?";
    const v = Number(raw);
    const startDay = start?.slice(0, 10) ?? "";
    if (!startDay) return;
    switch (metric) {
      case "steps":
        if (Number.isFinite(v)) this.add(this.perSource, `steps|${startDay}|${src}`, v);
        break;
      case "kcal":
        if (Number.isFinite(v)) this.add(this.perSource, `kcal|${startDay}|${src}`, kcal(v, attr(t, "unit")));
        break;
      case "dist":
        if (Number.isFinite(v)) this.add(this.perSource, `dist|${startDay}|${src}`, miles(v, attr(t, "unit")));
        break;
      case "vo2":
        if (Number.isFinite(v)) this.vo2.set(startDay, v);
        break;
      case "rhr":
      case "hrv":
      case "hr": {
        if (!Number.isFinite(v)) break;
        const k = `${metric}|${startDay}`;
        const a = this.avg.get(k) ?? { sum: 0, n: 0 };
        a.sum += v; a.n++;
        this.avg.set(k, a);
        break;
      }
      case "weight": {
        if (!Number.isFinite(v)) break;
        const lb = /kg/i.test(attr(t, "unit") ?? "") ? v * 2.20462 : v;
        const ts = when(start).getTime();
        const prev = this.weight.get(startDay);
        if (!prev || ts >= prev.t) this.weight.set(startDay, { t: ts, lb });
        break;
      }
      case "sleep": {
        // Count asleep time toward the morning you woke up.
        const mins = (when(end).getTime() - when(start).getTime()) / 60000;
        const wakeDay = end?.slice(0, 10) ?? startDay;
        if (!(mins > 0 && mins < 24 * 60)) break;
        if (/Asleep/.test(raw)) {
          this.add(this.perSource, `sleep|${wakeDay}|${src}`, mins);
          if (/Deep/.test(raw)) this.add(this.perSource, `deep|${wakeDay}|${src}`, mins);
          if (/REM/.test(raw)) this.add(this.perSource, `rem|${wakeDay}|${src}`, mins);
        }
        break;
      }
    }
  }

  private workoutStart(t: string) {
    if (this.cur) this.workoutEnd();
    const start = attr(t, "startDate");
    const type = attr(t, "workoutActivityType") ?? "Workout";
    const d = when(start);
    if (!start || !Number.isFinite(d.getTime())) return;
    let mins = Number(attr(t, "duration"));
    const unit = attr(t, "durationUnit") ?? "min";
    if (Number.isFinite(mins)) mins = /^s/.test(unit) ? mins / 60 : /^h/.test(unit) ? mins * 60 : mins;
    const e = Number(attr(t, "totalEnergyBurned"));
    const dist = Number(attr(t, "totalDistance"));
    this.cur = {
      id: `${type}|${start}`,
      name: humanize(type),
      start_at: d.toISOString(),
      day: start.slice(0, 10),
      minutes: Number.isFinite(mins) ? Math.round(mins * 10) / 10 : undefined,
      kcal: Number.isFinite(e) && e > 0 ? Math.round(kcal(e, attr(t, "totalEnergyBurnedUnit"))) : undefined,
      miles: Number.isFinite(dist) && dist > 0 ? Math.round(miles(dist, attr(t, "totalDistanceUnit")) * 100) / 100 : undefined,
      source: attr(t, "sourceName"),
    };
    if (t.endsWith("/>")) this.workoutEnd();
  }

  private workoutEnd() {
    const w = this.cur!;
    this.cur = null;
    if (w.kcal === undefined && w.statKcal) w.kcal = Math.round(w.statKcal);
    if (w.miles === undefined && w.statMiles) w.miles = Math.round(w.statMiles * 100) / 100;
    const { statKcal, statMiles, ...row } = w;
    this.workouts.push(row);
  }

  finish(): { daily: DailyRow[]; workouts: WorkoutRow[] } {
    if (this.cur) this.workoutEnd();
    // Phone and watch both count steps and energy; keep the bigger source per day, not the sum.
    const best = new Map<string, number>(); // `${metric}|${day}`
    for (const [k, v] of this.perSource) {
      const [m, day] = k.split("|");
      const key = `${m}|${day}`;
      if (v > (best.get(key) ?? -1)) best.set(key, v);
    }
    const days = new Map<string, DailyRow>();
    const row = (day: string) => days.get(day) ?? (days.set(day, { day }), days.get(day)!);
    const r1 = (v: number) => Math.round(v * 10) / 10;
    for (const [k, v] of best) {
      const [m, day] = k.split("|");
      const r = row(day);
      if (m === "steps") r.steps = Math.round(v);
      else if (m === "kcal") r.active_kcal = Math.round(v);
      else if (m === "sleep") r.sleep_hours = Math.round((v / 60) * 100) / 100;
      else if (m === "deep") r.deep_hours = Math.round((v / 60) * 100) / 100;
      else if (m === "rem") r.rem_hours = Math.round((v / 60) * 100) / 100;
      else if (m === "dist") r.walk_run_miles = Math.round(v * 100) / 100;
    }
    for (const [k, a] of this.avg) {
      const [m, day] = k.split("|");
      if (m === "rhr") row(day).resting_hr = r1(a.sum / a.n);
      else if (m === "hrv") row(day).hrv_ms = r1(a.sum / a.n);
      else row(day).avg_hr = r1(a.sum / a.n);
    }
    for (const [day, w] of this.weight) row(day).weight_lb = r1(w.lb);
    for (const [day, v] of this.vo2) row(day).vo2max = r1(v);
    const seen = new Set<string>();
    const workouts = this.workouts.filter((w) => (seen.has(w.id) ? false : (seen.add(w.id), true)));
    return { daily: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)), workouts };
  }
}
