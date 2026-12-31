import { personalAllowed } from "@/lib/access";
import { monthOf } from "@/lib/budget";
import { todayKey } from "@/lib/dates";
import { sb, supabaseConfigured } from "@/lib/supabase";

// Saves what's typed on the Bills and budget card. Behind the dashboard key cookie (proxy.ts).
export const dynamic = "force-dynamic";

const amount = (v: unknown) => {
  const n = Math.round(Number(String(v ?? "").replace(/[$,\s]/g, "")) * 100) / 100;
  return Number.isFinite(n) && n >= 0 && n < 10_000_000 ? n : null;
};
const text = (v: unknown, max = 80) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);
const bad = (msg: string) => Response.json({ ok: false, reason: msg }, { status: 400 });

export async function POST(req: Request) {
  if (!personalAllowed || !supabaseConfigured) return Response.json({ ok: false, reason: "Not set up yet" }, { status: 503 });
  let body: any;
  try { body = await req.json(); } catch { return bad("Expected JSON"); }
  const month = monthOf(todayKey());
  let res: Response;
  switch (body?.action) {
    case "addBill": {
      const name = text(body.name), amt = amount(body.amount), day = Math.round(Number(body.dueDay));
      if (!name || amt === null || !(day >= 1 && day <= 31)) return bad("Add a name, an amount and a due day from 1 to 31");
      res = await sb("budget_bills", { method: "POST", headers: { prefer: "return=minimal" }, body: JSON.stringify({ name, amount: amt, due_day: day }) });
      break;
    }
    case "deleteBill": {
      const id = uuid(body.id);
      if (!id) return bad("Unknown bill");
      res = await sb(`budget_bills?id=eq.${id}`, { method: "DELETE" });
      break;
    }
    case "paid": {
      const id = uuid(body.id);
      if (!id) return bad("Unknown bill");
      res = body.paid
        ? await sb("budget_bill_paid?on_conflict=bill_id,month", { method: "POST", headers: { prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ bill_id: id, month }) })
        : await sb(`budget_bill_paid?bill_id=eq.${id}&month=eq.${month}`, { method: "DELETE" });
      break;
    }
    case "setBudget": {
      const amt = amount(body.amount);
      if (amt === null) return bad("Type the month's budget as a number");
      res = await sb("budget_months?on_conflict=month", { method: "POST", headers: { prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ month, budget: amt, updated_at: new Date().toISOString() }) });
      break;
    }
    case "addSpend": {
      const amt = amount(body.amount);
      if (amt === null || amt === 0) return bad("Type what you spent as a number");
      res = await sb("budget_spend", { method: "POST", headers: { prefer: "return=minimal" }, body: JSON.stringify({ day: todayKey(), amount: amt, note: text(body.note) || null }) });
      break;
    }
    case "deleteSpend": {
      const id = uuid(body.id);
      if (!id) return bad("Unknown entry");
      res = await sb(`budget_spend?id=eq.${id}`, { method: "DELETE" });
      break;
    }
    default:
      return bad("Unknown action");
  }
  return res.ok ? Response.json({ ok: true }) : Response.json({ ok: false, reason: res.status === 404 ? "Run the newest supabase/setup.sql" : `Storage answered ${res.status}` }, { status: 502 });
}
