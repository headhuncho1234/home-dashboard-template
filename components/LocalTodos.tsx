"use client";
import { useEffect, useState } from "react";

// A simple to-do list that saves on this screen. Used on the Home page when there's no morning digest.
type Todo = { id: string; t: string; done: boolean };
const KEY = "dash_todos_v1";

export default function LocalTodos() {
  const [items, setItems] = useState<Todo[] | null>(null);
  const [text, setText] = useState("");
  useEffect(() => { try { setItems(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch { setItems([]); } }, []);
  const put = (next: Todo[]) => { setItems(next); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {} };
  if (!items) return null;
  return (
    <div className="ltodos" data-noswipe>
      <form className="bud-form" onSubmit={(e) => { e.preventDefault(); const t = text.trim(); if (!t) return; put([{ id: `${Date.now()}`, t: t.slice(0, 120), done: false }, ...items]); setText(""); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a to-do" maxLength={120} />
        <button type="submit" className="btn">Add</button>
      </form>
      <div className="checks scrolly">
        {items.map((i) => (
          <div key={i.id} className={`chk${i.done ? " on" : ""}`}>
            <button type="button" className="box" onClick={() => put(items.map((x) => (x.id === i.id ? { ...x, done: !x.done } : x)))} aria-pressed={i.done} aria-label={i.done ? "Mark not done" : "Mark done"}>{i.done ? "✓" : ""}</button>
            <span className="t">{i.t}</span>
            <button type="button" className="x" onClick={() => put(items.filter((x) => x.id !== i.id))} aria-label="Remove">×</button>
          </div>
        ))}
        {!items.length ? <p className="muted">Nothing yet. Add your first to-do above.</p> : null}
      </div>
      {items.some((i) => i.done) ? <button type="button" className="linkish" onClick={() => put(items.filter((i) => !i.done))}>Clear done</button> : null}
    </div>
  );
}
