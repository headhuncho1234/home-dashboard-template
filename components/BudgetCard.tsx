"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Budget } from "@/lib/budget";

// Bills and budget: tap a bill to mark it paid, add bills and spending, set the month's budget.
// Everything saves to your own Supabase through /api/budget. In the sample view nothing saves.
const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n % 1 ? 2 : 0 });
const when = (inDays: number, dueDate: string) =>
  inDays === 0 ? "Due today" : inDays === 1 ? "Due tomorrow" : inDays < 0 ? `${-inDays} day${inDays === -1 ? "" : "s"} late` : `Due ${new Date(`${dueDate}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`;

export default function BudgetCard({ b, demo = false }: { b: Budget; demo?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState<null | "bill" | "spend" | "budget">(null);
  const [paid, setPaid] = useState<Record<string, boolean>>(() => Object.fromEntries(b.bills.map((x) => [x.id, x.paid])));

  async function send(body: object) {
    if (demo) { setErr("Sample view: nothing is saved"); return false; }
    setBusy(true); setErr(null);
    const r = await fetch("/api/budget", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then((x) => x.json()).catch(() => ({ ok: false, reason: "No connection" }));
    setBusy(false);
    if (!r.ok) { setErr(r.reason || "Couldn't save"); return false; }
    router.refresh();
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
