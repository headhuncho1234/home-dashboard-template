"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const COOKIE = "dash_loc";

// Asks the browser for this screen's location, keeps it in a cookie for the weather,
// and names the city with a free reverse-geocoding service.
export default function LocateButton({ hasLocation, label }: { hasLocation: boolean; label: string }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "denied" | "unsupported">("idle");

  function locate() {
    if (!("geolocation" in navigator)) return setState("unsupported");
    setState("busy");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const lat = Math.round(coords.latitude * 100) / 100;
        const lon = Math.round(coords.longitude * 100) / 100;
        let city = "Your location";
        try {
          const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`);
          const j = await r.json();
          city = j.city || j.locality || j.principalSubdivision || city;
        } catch { /* keep the generic name */ }
        document.cookie = `${COOKIE}=${encodeURIComponent(JSON.stringify({ lat, lon, label: city }))}; path=/; max-age=31536000; samesite=lax; secure`;
        setState("idle");
        router.refresh();
      },
      (err) => setState(err.code === err.PERMISSION_DENIED ? "denied" : "idle"),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 3600_000 },
    );
  }

  // First visit on a screen: ask right away. Later visits refresh quietly if allowed.
  useEffect(() => {
    if (!hasLocation) { locate(); return; }
    navigator.permissions?.query({ name: "geolocation" as PermissionName }).then((p) => { if (p.state === "granted") locate(); }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <button className="locate" onClick={(e) => { e.preventDefault(); e.stopPropagation(); locate(); }} title="Use this screen's location">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
      {state === "busy" ? "Locating…" : state === "denied" ? `${label} · location off` : state === "unsupported" ? "No location on this screen" : label}
    </button>
  );
}
