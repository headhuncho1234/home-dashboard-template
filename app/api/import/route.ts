import { sb, supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// Receives small batches from the /import page (Apple Health history, summarised in the browser).
// Behind the dashboard key cookie like every other page (see proxy.ts).
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const n = (v: unknown, max = 1e7) => (typeof v === "number" && Number.isFinite(v) && Math.abs(v) < max ? Math.round(v * 100) / 100 : null);
const s = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

export async function POST(req: Request) {
  if (!supabaseConfigured) return new Response("Storage not configured", { status: 503 });
  const raw = await req.text();
  if (raw.length > 2_000_000) return new Response("Batch too large", { status: 413 });
  let body: any;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("Expected JSON", { status: 400 });
  }
  const daily = (Array.isArray(body?.daily) ? body.daily : []).slice(0, 1000).flatMap((d: any) =>
    typeof d?.day === "string" && DAY.test(d.day)
      ? [{
          day: d.day,
          sleep_hours: n(d.sleep_hours, 24), deep_hours: n(d.deep_hours, 24), rem_hours: n(d.rem_hours, 24),
          steps: n(d.steps, 500000) === null ? null : Math.round(d.steps), active_kcal: n(d.active_kcal, 50000) === null ? null : Math.round(d.active_kcal),
          resting_hr: n(d.resting_hr, 300), avg_hr: n(d.avg_hr, 300), weight_lb: n(d.weight_lb, 1500),
          hrv_ms: n(d.hrv_ms, 1000), vo2max: n(d.vo2max, 120), walk_run_miles: n(d.walk_run_miles, 300),
          updated_at: new Date().toISOString(),
        }]
      : [],
  );
  const workouts = (Array.isArray(body?.workouts) ? body.workouts : []).slice(0, 1000).flatMap((w: any) => {
    const start = typeof w?.start_at === "string" ? new Date(w.start_at) : null;
    const id = s(w?.id, 160);
    if (!id || !start || !Number.isFinite(start.getTime()) || typeof w.day !== "string" || !DAY.test(w.day)) return [];
    return [{
      id, name: s(w.name, 80) ?? "Workout", start_at: start.toISOString(), day: w.day,
      minutes: n(w.minutes, 10000), kcal: n(w.kcal, 50000) === null ? null : Math.round(w.kcal), miles: n(w.miles, 1000),
      source: s(w.source, 60), updated_at: new Date().toISOString(),
    }];
  });
  const put = (table: string, conflict: string, rows: unknown[]) =>
    rows.length
      ? sb(`${table}?on_conflict=${conflict}`, { method: "POST", headers: { prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(rows) })
      : Promise.resolve(new Response(null, { status: 204 }));
  const [a, b] = await Promise.all([put("health_daily", "day", daily), put("health_workouts", "id", workouts)]);
  if (!a.ok || !b.ok) return new Response(`Storage answered ${a.ok ? b.status : a.status}`, { status: 502 });
  return Response.json({ ok: true, daily: daily.length, workouts: workouts.length });
}
