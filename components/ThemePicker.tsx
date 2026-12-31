"use client";
import { useEffect, useState } from "react";

// The Colors button in the dock. Picking a color changes this screen right away and is remembered.
export const THEMES = [
  { id: "blush", label: "Blush", dot: "#d4567e" },
  { id: "peach", label: "Peach", dot: "#d96d3b" },
  { id: "red", label: "Red", dot: "#c8323e" },
  { id: "lavender", label: "Lavender", dot: "#7d5cbf" },
  { id: "blue", label: "Blue", dot: "#2f5fd0" },
  { id: "ocean", label: "Ocean", dot: "#3f7fb5" },
  { id: "sage", label: "Sage", dot: "#4f8a63" },
] as const;

export function setTheme(id: string) {
  document.documentElement.dataset.theme = id;
  document.cookie = `dash_theme=${id}; path=/; max-age=31536000; samesite=lax`;
}

export default function ThemePicker() {
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState<string>("");
  useEffect(() => setCur(document.documentElement.dataset.theme || ""), []);
  return (
    <>
      <button type="button" className="colorbtn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Change colors">
        <span className="swirl" aria-hidden="true" /><span className="dl">Colors</span><span className="ds">Colors</span>
      </button>
      {open ? (
        <div className="themepop" role="dialog" aria-label="Colors" data-noswipe>
          <div className="themegrid">
            {THEMES.map((t) => (
              <button key={t.id} type="button" className={`swatch${cur === t.id ? " on" : ""}`} onClick={() => { setTheme(t.id); setCur(t.id); }}>
                <i style={{ background: t.dot }} />{t.label}
              </button>
            ))}
          </div>
          <a className="themeset" href="/setup">Change name, city and more ›</a>
        </div>
      ) : null}
    </>
  );
}
