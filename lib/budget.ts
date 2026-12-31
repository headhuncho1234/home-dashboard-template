import { lockedReason, personalAllowed } from "./access";
import { daysBetween, todayKey } from "./dates";
import type { Result } from "./result";
import { sb, supabaseConfigured } from "./supabase";

// Bills and budget, typed in on the dashboard itself. No bank connection: monthly bills with a due
// day, a budget for the month, and spending you add as you go. Stored in your own Supabase project
// (tables budget_bills, budget_bill_paid, budget_months, budget_spend in supabase/setup.sql).

export type BillStatus = "paid" | "overdue" | "today" | "soon" | "later";
export type Bill = { id: string; name: string; amount: number; dueDay: number; dueDate: string; inDays: number; paid: boolean; status: BillStatus };
export type Spend = { id: string; day: string; amount: number; note?: string };
export type Budget = {
  month: string; // YYYY-MM
  monthLabel: string;
  budget: number | null;
  spent: number;
  left: number | null;
  billsTotal: number;
  billsUnpaid: number;
  bills: Bill[];
  recent: Spend[];
  daysLeft: number;
};

const money = (v: unknown) => Math.round(Number(v) * 100) / 100;
export const monthOf = (day: string) => day.slice(0, 7);
const lastDay = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
const nextMonthStart = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1)).toISOString().slice(0, 10);
const dueDateIn = (month: string, dueDay: number) => `${month}-${String(Math.min(Math.max(1, dueDay), lastDay(month))).padStart(2, "0")}`;

export function shapeBudget(today: string, raw: { budget: number | null; bills: { id: string; name: string; amount: number; due_day: number }[]; paidIds: Set<string>; spend: Spend[] }): Budget {
  const month = monthOf(today);
  const bills: Bill[] = raw.bills.map((b) => {
    const dueDate = dueDateIn(month, b.due_day);
    const inDays = daysBetween(today, dueDate);
    const paid = raw.paidIds.has(b.id);
    const status: BillStatus = paid ? "paid" : inDays < 0 ? "overdue" : inDays === 0 ? "today" : inDays <= 7 ? "soon" : "later";
    return { id: b.id, name: b.name, amount: money(b.amount), dueDay: b.due_day, dueDate, inDays, paid, status };
  });
  const order: Record<BillStatus, number> = { overdue: 0, today: 1, soon: 2, later: 3, paid: 4 };
  bills.sort((a, b) => order[a.status] - order[b.status] || a.dueDay - b.dueDay);
  const spent = money(raw.spend.reduce((a, s) => a + s.amount, 0));
  return {
    month,
    monthLabel: new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" }),
    budget: raw.budget,
    spent,
    left: raw.budget === null ? null : money(raw.budget - spent),
    billsTotal: money(bills.reduce((a, b) => a + b.amount, 0)),
    billsUnpaid: money(bills.filter((b) => !b.paid).reduce((a, b) => a + b.amount, 0)),
    bills,
    recent: raw.spend.slice(0, 6),
    daysLeft: daysBetween(today, `${month}-${String(lastDay(month)).padStart(2, "0")}`) + 1,
  };
}

export async function getBudget(): Promise<Result<Budget>> {
  if (!personalAllowed) return { ok: false, reason: lockedReason };
  if (!supabaseConfigured) return { ok: false, reason: "Needs Supabase. See the setup guide" };
  const today = todayKey();
  const month = monthOf(today);
  try {
    const [b, p, m, s] = await Promise.all([
      sb("budget_bills?select=id,name,amount,due_day&order=due_day.asc&limit=100"),
      sb(`budget_bill_paid?select=bill_id&month=eq.${month}&limit=200`),
      sb(`budget_months?select=budget&month=eq.${month}&limit=1`),
      sb(`budget_spend?select=id,day,amount,note&day=gte.${month}-01&day=lt.${nextMonthStart(month)}&order=day.desc,created_at.desc&limit=500`),
    ]);
    if (!b.ok || !p.ok || !m.ok || !s.ok) {
      const bad = [b, p, m, s].find((r) => !r.ok)!;
      return { ok: false, reason: bad.status === 404 ? "Run the newest supabase/setup.sql in Supabase" : `Storage answered ${bad.status}` };
    }
    const bills = (await b.json()) as { id: string; name: string; amount: number; due_day: number }[];
    const paidIds = new Set(((await p.json()) as { bill_id: string }[]).map((r) => r.bill_id));
    const months = (await m.json()) as { budget: number }[];
    const spend = ((await s.json()) as { id: string; day: string; amount: number; note: string | null }[]).map((r) => ({ id: r.id, day: r.day, amount: money(r.amount), note: r.note || undefined }));
    return { ok: true, data: shapeBudget(today, { budget: months[0] ? money(months[0].budget) : null, bills, paidIds, spend }) };
  } catch {
    return { ok: false, reason: "Couldn't reach storage" };
  }
}
