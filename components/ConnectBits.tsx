"use client";
import { useState } from "react";

// Small pieces for the Connect pages: paste-and-save a link, copy a value, set up the database.
const year = 60 * 60 * 24 * 365;

export function SaveLink({ cookie, placeholder, current }: { cookie: string; placeholder: string; current?: string }) {
  const [v, setV] = useState(current ?? "");
  const [msg, setMsg] = useState("");
  function save() {
    const u = v.trim().replace(/^webcals?:\/\//i, "https://");
    if (!/^https:\/\/\S+$/.test(u)) return setMsg("That doesn't look like a link. Paste the whole thing you copied.");
    document.cookie = `${cookie}=${encodeURIComponent(u)}; path=/; max-age=${year}; samesite=lax`;
    location.href = "/";
  }
  function remove() {
    document.cookie = `${cookie}=; path=/; max-age=0`;
    location.href = "/";
  }
  return (
    <div className="setup">
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} inputMode="url" autoFocus />
      {msg ? <small className="chk-err">{msg}</small> : null}
      <div className="row end">
        {current ? <button type="button" className="btn ghost" onClick={remove}>Remove it</button> : null}
        <button type="button" className="btn" onClick={save}>Save and go back</button>
      </div>
    </div>
  );
}

export function Copy({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="copyrow">
      <span className="k">{label}</span>
      <code>{value}</code>
      <button type="button" className="pill" onClick={() => navigator.clipboard?.writeText(value).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); })}>{done ? "Copied" : "Copy"}</button>
    </div>
  );
}

export function SetupDb() {
  const [state, setState] = useState<"idle" | "busy" | "ok" | string>("idle");
  async function go() {
    setState("busy");
    const r = await fetch("/api/setup-db", { method: "POST" }).then((x) => x.json()).catch(() => ({ ok: false, reason: "No connection" }));
    setState(r.ok ? "ok" : r.reason || "Couldn't set it up");
  }
  return (
    <div className="row">
      <button type="button" className="btn" onClick={go} disabled={state === "busy"}>{state === "busy" ? "Setting up…" : "Set up now"}</button>
      {state === "ok" ? <span className="muted">Done. Go back and it's ready.</span> : state !== "idle" && state !== "busy" ? <span className="chk-err">{state}</span> : null}
    </div>
  );
}
