"use client";
import { useEffect, useState } from "react";

// Tappable checklist rows, kept on this screen (localStorage) and keyed by `storeKey`.
type Item = { id: string; name: string; sub?: string; done?: boolean };

export default function TaskChecks({ items, storeKey, className = "" }: { items: Item[]; storeKey?: string; className?: string }) {
  const [done, setDone] = useState<Record<string, boolean>>(() => Object.fromEntries(items.map((i) => [i.id, !!i.done])));
  useEffect(() => {
    if (!storeKey) return;
    try { setDone((d) => ({ ...d, ...JSON.parse(localStorage.getItem(storeKey) || "{}") })); } catch {}
  }, [storeKey]);
  const busy = null as string | null;
  const [err, setErr] = useState<string | null>(null);

  function toggle(id: string, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const next = !done[id];
    setDone((d) => ({ ...d, [id]: next }));
    setErr(null);
    if (storeKey) {
      setDone((d) => {
        try { localStorage.setItem(storeKey, JSON.stringify(d)); } catch {}
        return d;
      });
    }
  }

  return (
    <div className={`checks ${className}`} data-noswipe>
      {items.map((i) => (
        <button key={i.id} type="button" className={`chk${done[i.id] ? " on" : ""}${busy === i.id ? " busy" : ""}`} onClick={(e) => toggle(i.id, e)} aria-pressed={!!done[i.id]}>
          <span className="box" aria-hidden="true">{done[i.id] ? "✓" : ""}</span>
          <span className="t">{i.name}{i.sub ? <small>{i.sub}</small> : null}</span>
        </button>
      ))}
      {err ? <div className="chk-err">{err}</div> : null}
    </div>
  );
}
