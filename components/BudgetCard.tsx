"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { monthOf, shapeBudget, type Budget, type RawBill, type Spend } from "@/lib/budgetcalc";

// Bills and budget: tap a bill to mark it paid, add bills and spending, set the month's budget.
// mode "server": saves to your own Supabase through /api/budget, shared by every screen.
// mode "local": no database needed; saves in this browser only. "demo": sample data, nothing saves.
type Store = { bills: RawBill[]; paid: Record<string, string[]>; budgets: Record<string, number>; spend: Spend[] };
const KEY = "dash_budget_v1";
const empty: Store = { bills: [], paid: {}, budgets: {}, spend: [] };
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
const num = (v: unknown) => { const n = Math.round(Number(String(v ?? "").replace(/[$,\s]/g, "")) * 100) / 100; return Number.isFinite(n) && n >= 0 ? n : null; };
function load(): Store { try { return { ...empty, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return empty; } }
function shape(st: Store): Budget {
  const today = localToday(), m = monthOf(today);
  return shapeBudget(today, { budget: st.budgets[m] ?? null, bills: st.bills, paidIds: new Set(st.paid[m] ?? []), spend: [...st.spend].sort((a, b) => b.day.localeCompare(a.day)) });
}
// Applies one action to this screen's saved data. Returns an error message, or null when saved.
function applyLocal(st: Store, body: any): [Store, string | null] {
  const m = monthOf(localToday());
  switch (body.action) {
    case "addBill": {
      const amt = num(body.amount), day = Math.round(Number(body.dueDay)), name = String(body.name ?? "").trim().slice(0, 80);
      if (!name || amt === null || !(day >= 1 && day <= 31)) return [st, "Add a name, an amount and a due day from 1 to 31"];
      return [{ ...st, bills: [...st.bills, { id: newId(), name, amount: amt, due_day: day }] }, null];
    }
    case "deleteBill": return [{ ...st, bills: st.bills.filter((b) => b.id !== body.id) }, null];
    case "paid": {
      const cur = new Set(st.paid[m] ?? []);
      if (body.paid) cur.add(body.id); else cur.delete(body.id);
      return [{ ...st, paid: { ...st.paid, [m]: [...cur] } }, null];
    }
    case "setBudget": {
      const amt = num(body.amount);
      return amt === null ? [st, "Type the month's budget as a number"] : [{ ...st, budgets: { ...st.budgets, [m]: amt } }, null];
    }
    case "addSpend": {
      const amt = num(body.amount);
      if (!amt) return [st, "Type what you spent as a number"];
      // Keep about a year of spending so this screen's storage stays small.
      const keepFrom = `${Number(m.slice(0, 4)) - 1}${m.slice(4)}`;
      return [{ ...st, spend: [{ id: newId(), day: localToday(), amount: amt, note: String(body.note ?? "").trim().slice(0, 80) || undefined }, ...st.spend.filter((x) => x.day.slice(0, 7) >= keepFrom)] }, null];
    }
    case "deleteSpend": return [{ ...st, spend: st.spend.filter((x) => x.id !== body.id) }, null];
  }
  return [st, "Unknown action"];
}
const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n % 1 ? 2 : 0 });
const when = (inDays: number, dueDate: string) =>
  inDays === 0 ? "Due today" : inDays === 1 ? "Due tomorrow" : inDays < 0 ? `${-inDays} day${inDays === -1 ? "" : "s"} late` : `Due ${new Date(`${dueDate}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`;

export default function BudgetCard({ b: serverB, mode }: { b?: Budget; mode: "server" | "local" | "demo" }) {
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  useEffect(() => { if (mode === "local") setStore(load()); }, [mode]);
  const b = mode === "local" ? (store ? shape(store) : null) : serverB ?? null;
  if (!b) return <div className="bud" />;
  return <BudgetInner b={b} mode={mode} onLocal={(body) => {
    const [next, err] = applyLocal(store ?? load(), body);
    if (!err) { setStore(next); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { return "This screen couldn't save. Is private browsing on?"; } }
    return err;
  }} refresh={() => router.refresh()} />;
}

function BudgetInner({ b, mode, onLocal, refresh }: { b: Budget; mode: "server" | "local" | "demo"; onLocal: (body: object) => string | null; refresh: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState<null | "bill" | "spend" | "budget">(null);
  const [paidSet, setPaid] = useState<Record<string, boolean>>({});
  const paid: Record<string, boolean> = { ...Object.fromEntries(b.bills.map((x) => [x.id, x.paid])), ...paidSet };

  async function send(body: object) {
    if (mode === "demo") { setErr("Sample view: nothing is saved"); return false; }
    if (mode === "local") { const e = onLocal(body); setErr(e); return !e; }
    setBusy(true); setErr(null);
    const r = await fetch("/api/budget", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then((x) => x.json()).catch(() => ({ ok: false, reason: "No connection" }));
    setBusy(false);
    if (!r.ok) { setErr(r.reason || "Couldn't save"); return false; }
    refresh();
    return true;
  }
  async function togglePaid(id: string) {
    const next = !paid[id];
    setPaid((p) => ({ ...p, [id]: next }));
    if (!(await send({ action: "paid", id, paid: next }))) setPaid((p) => ({ ...p, [id]: !next }));
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const ok = form === "bill" ? await send({ action: "addBill", name: f.name, amount: f.amount, dueDay: f.dueDay })
      : form === "spend" ? await send({ action: "addSpend", amount: f.amount, note: f.note })
      : await send({ action: "setBudget", amount: f.amount });
    if (ok) setForm(null);
  }

  const pct = b.budget ? Math.min(1, b.spent / b.budget) : 0;
  const over = b.left !== null && b.left < 0;
  const open = b.bills.filter((x) => !paid[x.id]);

  return (
    <div className="bud" data-noswipe>
      <div className="bud-bills">
        <h3>BILLS THIS MONTH <span>{open.length ? `${usd(b.billsUnpaid)} left to pay` : b.bills.length ? "All paid" : ""}</span></h3>
        {b.bills.length ? (
          <ul className="bills scrolly">
            {b.bills.map((x) => (
              <li key={x.id}>
                <button type="button" className={`bill ${paid[x.id] ? "paid" : x.status}`} onClick={() => togglePaid(x.id)} disabled={busy} aria-pressed={!!paid[x.id]}>
                  <span className="box" aria-hidden="true">{paid[x.id] ? "✓" : ""}</span>
                  <span className="n">{x.name}<small>{paid[x.id] ? "Paid" : when(x.inDays, x.dueDate)}</small></span>
                  <b>{usd(x.amount)}</b>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="muted">No bills yet. Add rent, phone, subscriptions and the day each is due.</p>}
      </div>

      <div className="bud-side">
        <h3>{b.monthLabel.toUpperCase()} BUDGET</h3>
        {b.budget !== null ? (
          <>
            <div className={`bud-left${over ? " over" : ""}`}><b>{usd(Math.abs(b.left!))}</b><span>{over ? "over budget" : "left"}</span></div>
            <div className="prog"><i style={{ width: `${pct * 100}%` }} /></div>
            <div className="bud-meta">{usd(b.spent)} of {usd(b.budget)} spent · {b.daysLeft} day{b.daysLeft === 1 ? "" : "s"} to go{!over && b.left && b.daysLeft ? ` · about ${usd(Math.floor(b.left / b.daysLeft))} a day` : ""}</div>
          </>
        ) : <p className="muted">Set a budget for {b.monthLabel} to see what's left.</p>}
        {b.recent.length ? (
          <ul className="spends">
            {b.recent.slice(0, 3).map((s) => <li key={s.id}><span>{s.note || "Spending"}</span><b>{usd(s.amount)}</b></li>)}
          </ul>
        ) : null}
      </div>

      <div className="bud-actions">
        {form ? (
          <form onSubmit={submit} className="bud-form">
            {form === "bill" ? (
              <>
                <input name="name" placeholder="Bill name" required maxLength={80} autoFocus />
                <input name="amount" placeholder="Amount" inputMode="decimal" required />
                <input name="dueDay" placeholder="Due day (1–31)" inputMode="numeric" required />
              </>
            ) : form === "spend" ? (
              <>
                <input name="amount" placeholder="Amount spent" inputMode="decimal" required autoFocus />
                <input name="note" placeholder="What for (optional)" maxLength={80} />
              </>
            ) : (
              <input name="amount" placeholder={`Budget for ${b.monthLabel}`} inputMode="decimal" required autoFocus defaultValue={b.budget ?? ""} />
            )}
            <button type="submit" className="btn" disabled={busy}>Save</button>
            {form === "bill" && b.bills.length ? (
              <span className="bud-remove">Remove: {b.bills.map((x) => <button key={x.id} type="button" className="pill" disabled={busy} onClick={() => send({ action: "deleteBill", id: x.id })}>× {x.name}</button>)}</span>
            ) : null}
            {form === "spend" && b.recent.length ? (
              <span className="bud-remove">Undo: {b.recent.slice(0, 3).map((x) => <button key={x.id} type="button" className="pill" disabled={busy} onClick={() => send({ action: "deleteSpend", id: x.id })}>× {usd(x.amount)}{x.note ? ` ${x.note}` : ""}</button>)}</span>
            ) : null}
            <button type="button" className="btn ghost" onClick={() => setForm(null)}>Cancel</button>
          </form>
        ) : (
          <>
            <button type="button" className="pill" onClick={() => setForm("spend")}>+ Spending</button>
            <button type="button" className="pill" onClick={() => setForm("bill")}>+ Bill</button>
            <button type="button" className="pill" onClick={() => setForm("budget")}>{b.budget === null ? "Set budget" : "Edit budget"}</button>
          </>
        )}
        {err ? <span className="chk-err">{err}</span> : null}
      </div>
    </div>
  );
}
