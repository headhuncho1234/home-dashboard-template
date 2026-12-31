import HistoryView from "@/components/HistoryView";
import { addDays, todayKey } from "@/lib/dates";
import { mondayOf, planTotals, type Logged, type Week } from "@/lib/history";

// Made-up history, for checking the layout without the access key.
export const dynamic = "force-dynamic";
export const metadata = { title: "Workout history (sample)", robots: { index: false } };

const week = (monday: string, n: number): Week => {
  const items: Logged[] = Array.from({ length: n }, (_, i) => {
    const kind = (["run", "strength", "walk", "run", "strength"] as const)[i % 5];
    const day = addDays(monday, i);
    return { name: kind === "run" ? "Running" : kind === "walk" ? "Walking" : "Traditional Strength Training", start: `${day}T${12 + i}:00:00Z`, day, minutes: 35 + i * 3, kcal: 240 + i * 20, miles: kind === "run" ? 2 + (i % 2) : kind === "walk" ? 1.5 : 0, kind };
  });
  const sum = (f: (x: Logged) => number) => items.reduce((a, x) => a + f(x), 0);
  return { monday, items, sessions: n, minutes: sum((x) => x.minutes), kcal: sum((x) => x.kcal), runMi: sum((x) => (x.kind === "run" ? x.miles : 0)), walkMi: sum((x) => (x.kind === "walk" ? x.miles : 0)), strength: items.filter((x) => x.kind === "strength").length };
};

export default function DemoHistory() {
  const t = todayKey();
  const m0 = mondayOf(t);
  const weeks = Array.from({ length: 16 }, (_, i) => week(addDays(m0, -7 * i), i === 0 ? 3 : 3 + (i % 3)));
  const avg = (label: string) => ({ label, sessions: 4.2, minutes: 180, kcal: 1900, runMi: 6.1, walkMi: 4.0, strength: 2.3 });
  const months = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(Date.UTC(2024, 6 + i, 15));
    return { m: d.toISOString().slice(0, 7), v: 30 + Math.sin(i / 4) * 3 + i * 0.12 };
  });
  return (
    <HistoryView
      demo
      h={{
        weeks, total: 640, first: "2019-03-04", thisWeek: weeks[0],
        averages: [avg("4 weeks"), avg("12 weeks"), avg("1 year")],
        plan: planTotals(),
        hrv: { recent: 48, baseline: 52, series: Array.from({ length: 30 }, (_, i) => 45 + Math.sin(i / 3) * 6) },
        vo2: { latest: months[months.length - 1].v, on: addDays(t, -20), series: [], months },
        weight: { lb: 196.4, on: addDays(t, -1) },
      }}
    />
  );
}
