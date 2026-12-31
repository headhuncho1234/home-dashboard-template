"use client";
import { useEffect } from "react";

// Swipe left or right anywhere on a page to move between the dock's pages.
// Swipes that start inside something that scrolls sideways (the clip strip) or in
// a pop-out are left alone.
export default function SwipeNav({ order, active }: { order: string[]; active: string }) {
  useEffect(() => {
    document.documentElement.classList.remove("swipe-l", "swipe-r");
    let x0 = 0, y0 = 0, t0 = 0, skip = false;
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 1) { skip = true; return; }
      const el = e.target as HTMLElement | null;
      skip = !!el?.closest(".cliprow, .player, .tea, input, textarea, [data-noswipe]");
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now();
    };
    const end = (e: TouchEvent) => {
      if (skip) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      if (Date.now() - t0 > 700 || Math.abs(dx) < 80 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
      const i = order.indexOf(active);
      if (i < 0) return;
      const next = order[i + (dx < 0 ? 1 : -1)];
      if (next) {
        document.documentElement.classList.add(dx < 0 ? "swipe-l" : "swipe-r");
        // A full load keeps the screen-fit script in step with the new page.
        window.location.assign(next);
      }
    };
    window.addEventListener("touchstart", start, { passive: true });
    window.addEventListener("touchend", end, { passive: true });
    return () => { window.removeEventListener("touchstart", start); window.removeEventListener("touchend", end); };
  }, [order, active]);
  return null;
}
