// Made-up data for /demo. No real events or health numbers.
import type { CalEvent } from "./calendar";
import { addDays } from "./dates";
import type { Health } from "./health";
import type { Result } from "./result";
import { shapeBudget, type Budget } from "./budgetcalc";

const ok = <T,>(data: T): Result<T> => ({ ok: true, data });

export function calendar(today: string): Result<CalEvent[]> {
  const e = (d: number, title: string, start?: string): CalEvent => ({ title, day: addDays(today, d), start, ts: d, allDay: !start });
  return ok([e(0, "Team sync", "10:00 AM"), { ...e(0, "Soccer practice", "5:30 PM"), tag: "extra" }, e(1, "Dentist", "9:30 AM"), e(2, "Book club")]);
}

export function health(today: string): Result<Health> {
  const sleepWeek = [7.2, 6.4, 8.1, 7.6, 5.9, 7.8, 7.1].map((hours, i) => ({ day: addDays(today, i - 6), hours }));
  const weightTrend = Array.from({ length: 14 }, (_, i) => ({ day: addDays(today, i - 13), lb: 192 - i * 0.2 + (i % 3) * 0.3 }));
  return ok({
    sleep: { date: today, hours: 7.1 },
    weight: { date: today, lb: 189.6, previousLb: 190.1 },
    goalLb: 180,
    workoutsToday: [{ name: "Walking", minutes: 32 }],
    workoutsRecent: [
      { name: "Walking", day: today, start: `${today} 07:10:00 -0500`, minutes: 32, kcal: 140 },
      { name: "Traditional Strength Training", day: addDays(today, -1), start: `${addDays(today, -1)} 18:20:00 -0500`, minutes: 54, kcal: 260, source: "Strong" },
      { name: "Running", day: addDays(today, -2), start: `${addDays(today, -2)} 07:05:00 -0500`, minutes: 24, kcal: 230 },
      { name: "Traditional Strength Training", day: addDays(today, -3), start: `${addDays(today, -3)} 18:00:00 -0500`, minutes: 61, kcal: 290, source: "Strong" },
    ],
    sleepWeek,
    weightTrend,
    receivedAt: new Date().toISOString(),
  });
}

export function budget(today: string): Result<Budget> {
  const bills = [
    { id: "s1", name: "Rent", amount: 1450, due_day: 1 },
    { id: "s2", name: "Phone", amount: 65, due_day: 12 },
    { id: "s3", name: "Car insurance", amount: 118, due_day: 18 },
    { id: "s4", name: "Streaming", amount: 15.49, due_day: 22 },
    { id: "s5", name: "Electric", amount: 92, due_day: 27 },
  ];
  const spend = [
    { id: "p1", day: today, amount: 42.18, note: "Groceries" },
    { id: "p2", day: addDays(today, -1), amount: 18, note: "Lunch" },
    { id: "p3", day: addDays(today, -2), amount: 60, note: "Gas" },
  ];
  return ok(shapeBudget(today, { budget: 900, bills, paidIds: new Set(["s1"]), spend }));
}
