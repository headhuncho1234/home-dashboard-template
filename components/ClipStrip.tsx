"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type ClipItem = { id: number; camera: string; time: string; src: string; poster: string | null };

// Motion clips as a scrollable strip of thumbnails; tap one to play it big.
export default function ClipStrip({ clips }: { clips: ClipItem[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const cur = open === null ? null : clips[open];
  const touch = useRef<number | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // Lock the page behind the player so a swipe moves clips, not the page.
  useEffect(() => {
    if (open === null) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function go(d: number) {
    setFailed(false);
    setOpen((i) => (i === null ? i : Math.min(clips.length - 1, Math.max(0, i + d))));
  }

  return (
    <>
      <div className="cliprow">
        {clips.map((c, i) => (
          <button key={c.id} className="clipbtn" onClick={() => { setFailed(false); setOpen(i); }} aria-label={`Play ${c.camera} clip from ${c.time}`}>
            <span className="thumb">
              {c.poster ? <img src={c.poster} alt="" loading="lazy" onError={(e) => ((e.currentTarget.style.display = "none"))} /> : null}
              <span className="play">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" /></svg>
              </span>
            </span>
            <figcaption><b>{c.camera}</b><span>{c.time}</span></figcaption>
          </button>
        ))}
      </div>
      {cur && mounted ? createPortal(
        <div className="player"
          onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => {
            const x0 = touch.current; touch.current = null;
            if (x0 === null) return;
            const dx = e.changedTouches[0].clientX - x0;
            if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1);
          }} role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && setOpen(null)}>
          <div className="pbox">
            <div className="ptop">
              <span><b>{cur.camera}</b> · {cur.time}</span>
              <button className="close" onClick={() => setOpen(null)} aria-label="Close">✕</button>
            </div>
            {failed ? (
              <p className="err">This clip wouldn't load. Blink may have removed it, or the sign-in needs a refresh on the Blink page.</p>
            ) : (
              <video key={cur.id} src={cur.src} poster={cur.poster ?? undefined} controls autoPlay playsInline muted preload="auto" onError={() => setFailed(true)} />
            )}
            <div className="nav">
              <button onClick={() => go(-1)} disabled={open === 0}>‹ Newer</button>
              <span className="clipcount" style={{ alignSelf: "center" }}>{(open ?? 0) + 1} of {clips.length}</span>
              <button onClick={() => go(1)} disabled={open === clips.length - 1}>Older ›</button>
            </div>
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  );
}
