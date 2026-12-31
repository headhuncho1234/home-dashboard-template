"use client";
import { useState } from "react";
import { THEMES, setTheme } from "@/components/ThemePicker";

// First-run setup: name, city for the weather, colors, and two optional links.
// Saved in this browser only (cookies), so each screen is set up once.
type Place = { lat: number; lon: number; label: string };
type Init = { name: string; place?: Place; theme: string; cal?: string; album?: string };
const year = 60 * 60 * 24 * 365;
const save = (k: string, v: string) => { document.cookie = `${k}=${encodeURIComponent(v)}; path=/; max-age=${year}; samesite=lax`; };
const drop = (k: string) => { document.cookie = `${k}=; path=/; max-age=0`; };

export default function SetupForm({ init }: { init: Init }) {
  const [name, setName] = useState(init.name);
  const [theme, pick] = useState(init.theme);
  const [place, setPlace] = useState<Place | undefined>(init.place);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<(Place & { sub: string })[]>([]);
  const [msg, setMsg] = useState("");
  const [cal, setCal] = useState(init.cal ?? "");
  const [album, setAlbum] = useState(init.album ?? "");
  const [more, setMore] = useState(Boolean(init.cal || init.album));

  async function search(e?: React.FormEvent) {
    e?.preventDefault();
    if (!q.trim()) return;
    setMsg("Looking…");
    try {
      const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q.trim())}&count=5&language=en&format=json`);
      const j = await r.json();
      const list = (j.results ?? []).map((x: any) => ({ lat: Math.round(x.latitude * 100) / 100, lon: Math.round(x.longitude * 100) / 100, label: String(x.name), sub: [x.admin1, x.country].filter(Boolean).join(", ") }));
      setHits(list);
      setMsg(list.length ? "" : "No city by that name. Try a nearby bigger city.");
    } catch { setMsg("Couldn't search right now. Try Use my location."); }
  }
  function here() {
    if (!("geolocation" in navigator)) return setMsg("This screen can't share its location. Type your city instead.");
    setMsg("Finding you…");
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      const lat = Math.round(coords.latitude * 100) / 100, lon = Math.round(coords.longitude * 100) / 100;
      let label = "My location";
      try { const j = await (await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`)).json(); label = j.city || j.locality || label; } catch {}
      setPlace({ lat, lon, label }); setHits([]); setMsg("");
    }, () => setMsg("Location is off for this screen. Type your city instead."), { timeout: 15000 });
  }
  function done(skip = false) {
    if (!skip) {
      if (name.trim()) save("dash_name", name.trim().slice(0, 30)); else drop("dash_name");
      if (place) save("dash_loc", JSON.stringify(place));
      setTheme(theme);
      if (cal.trim()) save("dash_cal", cal.trim()); else drop("dash_cal");
      if (album.trim()) save("dash_album", album.trim()); else drop("dash_album");
    }
    save("dash_setup", "1");
    location.href = "/";
  }

  return (
    <div className="setup" data-noswipe>
      <label className="sf"><b>Your first name</b><span>For the greeting at the top.</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="First name" maxLength={30} autoComplete="given-name" />
      </label>

      <div className="sf"><b>Your city</b><span>For the weather.{place ? <> Now: <em>{place.label}</em></> : null}</span>
        <form className="row" onSubmit={search}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type your city" />
          <button type="submit" className="btn ghost">Find</button>
          <button type="button" className="btn ghost" onClick={here}>Use my location</button>
        </form>
        {hits.length ? (
          <div className="hits">{hits.map((h) => <button key={`${h.lat},${h.lon}`} type="button" className="pill" onClick={() => { setPlace(h); setHits([]); setQ(""); }}>{h.label}{h.sub ? `, ${h.sub}` : ""}</button>)}</div>
        ) : null}
        {msg ? <small className="muted">{msg}</small> : null}
      </div>

      <div className="sf"><b>Your colors</b><span>Tap one to try it. You can change it any time with the Colors button.</span>
        <div className="themegrid">
          {THEMES.map((t) => (
            <button key={t.id} type="button" className={`swatch${theme === t.id ? " on" : ""}`} onClick={() => { pick(t.id); setTheme(t.id); }}>
              <i style={{ background: t.dot }} />{t.label}
            </button>
          ))}
        </div>
      </div>

      {more ? (
        <>
          <label className="sf"><b>Calendar link (optional)</b>
            <span>iPhone: Calendar app › Calendars › ⓘ next to a calendar › turn on Public Calendar › Share Link › Copy. Google: Settings › your calendar › Secret address in iCal format.</span>
            <input value={cal} onChange={(e) => setCal(e.target.value)} placeholder="webcal://… or https://…" inputMode="url" />
          </label>
          <label className="sf"><b>Photo album link (optional)</b>
            <span>Photos app › a Shared Album › People icon › turn on Public Website › Share Link › Copy. A different photo shows each day.</span>
            <input value={album} onChange={(e) => setAlbum(e.target.value)} placeholder="https://www.icloud.com/sharedalbum/#…" inputMode="url" />
          </label>
        </>
      ) : <button type="button" className="linkish" onClick={() => setMore(true)}>+ Add your calendar or photos (optional)</button>}

      <div className="row end">
        <button type="button" className="btn ghost" onClick={() => done(true)}>Skip for now</button>
        <button type="button" className="btn" onClick={() => done()}>Save and open my dashboard</button>
      </div>
      <small className="muted">Saved on this screen only. Doing this on another screen (iPad, Echo Show) takes a minute.</small>
    </div>
  );
}
