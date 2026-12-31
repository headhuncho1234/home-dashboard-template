import { personalAllowed } from "./access";
import { todayKey } from "./dates";
import type { Result } from "./result";
import { sb, supabaseConfigured } from "./supabase";
import { monthOf, nextMonthStart, shapeBudget, type Budget } from "./budgetcalc";
export * from "./budgetcalc";

// Bills and budget, typed in on the dashboard itself. No bank connection. With Supabase set up it's
// saved there (tables in supabase/setup.sql) and shared by every screen; without it, the card saves
// on each screen by itself (see BudgetCard).
const money = (v: unknown) => Math.round(Number(v) * 100) / 100;

export const budgetOnServer = personalAllowed && supabaseConfigured;

export async function getBudget(tz?: string): Promise<Result<Budget>> {
  if (!budgetOnServer) return { ok: false, reason: "Saved on this screen" };
  const today = todayKey(new Date(), tz);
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
