"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { TeaItem } from "@/lib/feeds";

// "Top tea": a dock button that pops out a pop-art comic page, one panel per story.
const shouts = ["OMG!", "SPILL IT!", "NO WAY!", "TEA!", "WOW!", "GIRL…"];

export default function TeaPop({ items }: { items: TeaItem[] }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [open]);
  if (!items.length) return null;
  return (
    <>
      <button className="teabtn" onClick={() => setOpen(true)} aria-label="Open top tea">
        <span aria-hidden="true">☕</span><span className="dl">Top tea</span><span className="ds">Tea</span>
      </button>
      {open && mounted
        ? createPortal(
            <div className="tea" role="dialog" aria-modal="true" aria-label="Top tea" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
              <div className="teapage">
                <header className="teahead">
                  <h2>Top <em>Tea</em><span className="spark" aria-hidden="true">✦</span></h2>
                  <p>The latest from your feeds, plus the morning digest · tap a panel</p>
                  <button className="teaclose" onClick={() => setOpen(false)} aria-label="Close">✕</button>
                </header>
                <div className="panels">
                  {items.map((t, i) => (
                    <a key={t.link} className={`panel p${i % 6} ${t.kind}`} href={t.link} target="_blank" rel="noopener noreferrer">
                      <span className="burst">{t.kind === "breaking" ? "BREAKING!" : t.kind === "trend" ? (/reddit|^r\//i.test(t.outlet) ? "REDDIT IS SAYING…" : /\bx\b|twitter/i.test(t.outlet) ? "TRENDING ON X!" : "THE GIRLS ARE SAYING…") : shouts[i % shouts.length]}</span>
                      <span className="bubble">{t.title}{t.blurb ? <small>{t.blurb}</small> : null}</span>
                      <span className="outlet">{t.outlet} ›</span>
                    </a>
                  ))}
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
