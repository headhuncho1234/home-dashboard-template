"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

// Asks a camera for a fresh snapshot, then reloads the page data after Blink saves it.
export default function SnapButton({ kind, network, camera }: { kind: string; network: number; camera: number }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "err">("idle");
  return (
    <button
      className="snap"
      disabled={state === "busy"}
      onClick={async () => {
        setState("busy");
        const res = await fetch("/api/blink/snap", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, network, camera }) });
        if (!res.ok) return setState("err");
        setTimeout(() => { router.refresh(); setState("idle"); }, 8000);
      }}
    >
      {state === "busy" ? "Taking…" : state === "err" ? "Try again" : "New snapshot"}
    </button>
  );
}
