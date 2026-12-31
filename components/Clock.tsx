"use client";
import { useEffect, useState } from "react";

function parts(tz: string) {
  const now = new Date();
  const time = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit", hour12: true }).formatToParts(now);
  const hm = time.filter((p) => p.type !== "dayPeriod").map((p) => p.value).join("").trim();
  const ampm = time.find((p) => p.type === "dayPeriod")?.value ?? "";
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hour12: false }).format(now));
  const date = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "long", month: "long", day: "numeric" }).format(now);
  return { hm, ampm, hour, date };
}

export default function Clock({ tz, name, compact = false, also }: { tz: string; name: string; compact?: boolean; also?: { tz: string; city: string; who?: string } }) {
  const [p, setP] = useState(() => parts(tz));
  const [q, setQ] = useState(() => (also ? parts(also.tz) : null));
  useEffect(() => {
    const tick = () => {
      setP(parts(tz));
      if (also) setQ(parts(also.tz));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [tz, also?.tz]);
  const greeting = (p.hour < 12 ? "Good morning" : p.hour < 17 ? "Good afternoon" : "Good evening") + (name ? "," : "");
  if (compact) {
    return (
      <div className="clock-c" suppressHydrationWarning>
        <b>{p.hm}<span>{p.ampm}</span></b>
        <small>{p.date}</small>
      </div>
    );
  }
  return (
    <>
      <div className="kicker" suppressHydrationWarning>{p.date.toUpperCase()}</div>
      <div className="greet" suppressHydrationWarning>{greeting}{name ? <em>{name}</em> : null}</div>
      <div className="clockrow">
        <div className="clock" suppressHydrationWarning>{p.hm}<span>{p.ampm}</span></div>
        {also && q ? (
          <div className="also" suppressHydrationWarning>
            <div className="k">{also.city.toUpperCase()}</div>
            <div className="t">{q.hm}<span>{q.ampm}</span></div>
            {also.who ? <div className="w">{also.who}</div> : null}
          </div>
        ) : null}
      </div>
    </>
  );
}
