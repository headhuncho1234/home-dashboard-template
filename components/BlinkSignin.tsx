"use client";
import { useState } from "react";

// Sign in to Blink. The password goes straight to this dashboard's server, which
// uses it once to sign in to Blink and keeps only the resulting access tokens.
export default function BlinkSignin({ signedIn }: { signedIn: boolean }) {
  const [step, setStep] = useState<"form" | "code" | "done">(signedIn ? "done" : "form");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function post(url: string, body: object) {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch(url, { method: url.endsWith("signin") && "out" in body ? "DELETE" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      return await res.json().catch(() => ({ state: "error", reason: `Error ${res.status}` }));
    } finally {
      setBusy(false);
    }
  }

  if (step === "done") {
    return (
      <div className="bs">
        <p className="ok">Blink is connected. Your cameras show on the Home page.</p>
        <div className="row">
          <a className="btn" href="/home">Open Home</a>
          <button className="btn ghost" disabled={busy} onClick={async () => { await post("/api/blink/signin", { out: true }); setStep("form"); }}>Disconnect Blink</button>
        </div>
      </div>
    );
  }

  if (step === "code") {
    return (
      <form className="bs" onSubmit={async (e) => {
        e.preventDefault();
        const code = String(new FormData(e.currentTarget).get("code") ?? "");
        const r = await post("/api/blink/verify", { code });
        if (r.state === "done") setStep("done"); else setMsg(r.reason ?? "That didn't work");
      }}>
        <p>Blink sent you a code by text or email. Enter it here.</p>
        <input name="code" inputMode="numeric" autoComplete="one-time-code" placeholder="Code" required />
        <button className="btn" disabled={busy}>{busy ? "Checking…" : "Verify"}</button>
        {msg && <p className="err">{msg}</p>}
      </form>
    );
  }

  return (
    <form className="bs" onSubmit={async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const r = await post("/api/blink/signin", { email: f.get("email"), password: f.get("password") });
      if (r.state === "2fa") setStep("code");
      else if (r.state === "done") setStep("done");
      else setMsg(r.reason ?? "That didn't work");
    }}>
      <input name="email" type="email" autoComplete="username" placeholder="Blink email" required />
      <input name="password" type="password" autoComplete="current-password" placeholder="Blink password" required />
      <button className="btn" disabled={busy}>{busy ? "Signing in…" : "Sign in to Blink"}</button>
      {msg && <p className="err">{msg}</p>}
      <p className="fine">Your password is used once to sign in and isn&apos;t saved. Only Blink&apos;s access tokens are kept, encrypted.</p>
    </form>
  );
}
