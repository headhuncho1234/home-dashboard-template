// Pure bill and budget math, shared by the server (Supabase) and this-screen-only storage.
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
export type RawBill = { id: string; name: string; amount: number; due_day: number };

const money = (v: unknown) => Math.round(Number(v) * 100) / 100;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
export const monthOf = (day: string) => day.slice(0, 7);
const lastDay = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
export const nextMonthStart = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1)).toISOString().slice(0, 10);
const dueDateIn = (month: string, dueDay: number) => `${month}-${String(Math.min(Math.max(1, dueDay), lastDay(month))).padStart(2, "0")}`;

export function shapeBudget(today: string, raw: { budget: number | null; bills: RawBill[]; paidIds: Set<string>; spend: Spend[] }): Budget {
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
  const spend = raw.spend.filter((x) => monthOf(x.day) === month);
  const spent = money(spend.reduce((a, s) => a + s.amount, 0));
  return {
    month,
    monthLabel: new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" }),
    budget: raw.budget,
    spent,
    left: raw.budget === null ? null : money(raw.budget - spent),
    billsTotal: money(bills.reduce((a, b) => a + b.amount, 0)),
    billsUnpaid: money(bills.filter((b) => !b.paid).reduce((a, b) => a + b.amount, 0)),
    bills,
    recent: spend.slice(0, 6),
    daysLeft: daysBetween(today, `${month}-${String(lastDay(month)).padStart(2, "0")}`) + 1,
  };
}
