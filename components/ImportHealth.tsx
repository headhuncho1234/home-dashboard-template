"use client";
import { useState } from "react";
import { Unzip, UnzipInflate } from "fflate";
import { HealthSummariser } from "@/lib/healthxml";

type Phase = "idle" | "reading" | "sending" | "done" | "error";

// Reads Apple Health's export.zip (or export.xml) right here in the browser, a piece at a time,
// so even a huge or slightly damaged file works. Only daily totals and workouts are sent on.
export default function ImportHealth() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [pct, setPct] = useState(0);
  const [msg, setMsg] = useState("");
  const [result, setResult] = useState<{ days: number; workouts: number; first?: string; last?: string; partial?: boolean } | null>(null);

  async function run(file: File) {
    setResult(null);
    setPhase("reading");
    setPct(0);
    setMsg("Reading your export…");
    const sum = new HealthSummariser();
    const dec = new TextDecoder();
    let found = false;
    let partial = false;
    let lastPaint = 0;
    const isZip = /\.zip$/i.test(file.name) || file.type.includes("zip");
    try {
      const reader = file.stream().getReader();
      let readBytes = 0;
      let unzip: Unzip | null = null;
      let fileErr: unknown = null;
      if (isZip) {
        unzip = new Unzip((f) => {
          if (!/(^|\/)export\.xml$/i.test(f.name)) return;
          found = true;
          f.ondata = (err, chunk, final) => {
            if (err) { fileErr = err; return; }
            sum.push(dec.decode(chunk, { stream: !final }));
          };
          f.start();
        });
        unzip.register(UnzipInflate);
      } else {
        found = true;
      }
      for (;;) {
        const { value, done } = await reader.read();
        if (value) {
          readBytes += value.length;
          try {
            if (unzip) unzip.push(value, false);
            else sum.push(dec.decode(value, { stream: true }));
          } catch (e) {
            partial = true; // damaged spot: keep what was read so far
            break;
          }
          if (fileErr) { partial = true; break; }
          const now = Date.now();
          if (now - lastPaint > 250) {
            lastPaint = now;
            setPct(Math.round((readBytes / file.size) * 100));
            setMsg(`Reading your export… ${sum.records.toLocaleString()} records so far`);
            await new Promise((r) => setTimeout(r, 0));
          }
        }
        if (done) {
          try { if (unzip) unzip.push(new Uint8Array(0), true); } catch { partial = true; }
          break;
        }
      }
    } catch {
      partial = true;
    }
    if (!found) {
      setPhase("error");
      setMsg("Couldn't find export.xml inside that file. Pick the export.zip from the Health app.");
      return;
    }
    const { daily, workouts } = sum.finish();
    if (!daily.length && !workouts.length) {
      setPhase("error");
      setMsg("Nothing readable came out of that file.");
      return;
    }
    setPhase("sending");
    const batches: { daily?: unknown[]; workouts?: unknown[] }[] = [];
    for (let i = 0; i < daily.length; i += 400) batches.push({ daily: daily.slice(i, i + 400) });
    for (let i = 0; i < workouts.length; i += 300) batches.push({ workouts: workouts.slice(i, i + 300) });
    for (let i = 0; i < batches.length; i++) {
      setPct(Math.round((i / batches.length) * 100));
      setMsg(`Saving to your dashboard… ${i + 1} of ${batches.length}`);
      let ok = false;
      for (let tries = 0; tries < 3 && !ok; tries++) {
        const res = await fetch("/api/import", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(batches[i]) }).catch(() => null);
        ok = !!res?.ok;
        if (!ok) await new Promise((r) => setTimeout(r, 1500));
      }
      if (!ok) {
        setPhase("error");
        setMsg(`Saving stopped at batch ${i + 1} of ${batches.length}. Pick the file again to retry; nothing is doubled.`);
        return;
      }
    }
    setPct(100);
    setPhase("done");
    setResult({ days: daily.length, workouts: workouts.length, first: daily[0]?.day, last: daily[daily.length - 1]?.day, partial });
    setMsg("");
  }

  const busy = phase === "reading" || phase === "sending";
  return (
    <div className="card import">
      <header><h2>Import Apple Health history</h2><small>Stays private to this dashboard</small></header>
      <p className="imp-help">Pick <b>export.zip</b> from the Health app (or <b>export.xml</b> if you have it unzipped). It's read on this computer, and only daily totals and workouts are saved. This can take a few minutes for a big file. Keep this tab open.</p>
      <label className={`imp-pick${busy ? " off" : ""}`}>
        <input type="file" accept=".zip,.xml,application/zip,text/xml" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) run(f); e.target.value = ""; }} />
        {busy ? "Working…" : "Choose file"}
      </label>
      {phase !== "idle" ? (
        <div className="imp-prog" aria-live="polite">
          <div className="imp-bar"><span style={{ width: `${pct}%` }} /></div>
          {msg ? <p className={phase === "error" ? "imp-err" : ""}>{msg}</p> : null}
        </div>
      ) : null}
      {result ? (
        <div className="imp-done">
          <b>Done.</b> {result.days.toLocaleString()} days ({result.first} to {result.last}) and {result.workouts.toLocaleString()} workouts are on your dashboard.
          {result.partial ? <small>The file was damaged near the end, so the last part may be missing. Everything before it loaded.</small> : null}
          <a href="/workout">See your workouts ›</a>
        </div>
      ) : null}
    </div>
  );
}
