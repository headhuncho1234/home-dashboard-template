import { addDays, fmtDay, todayKey } from "@/lib/dates";

type M = { m: string; v: number };
const label = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", year: "numeric" });

// Where you were, where you are, and where to aim in 3 and 6 months. Milestones come from your data:
// the lowest month, the best month after it, the dip after that peak, and the latest reading.
export function vo2Story(months: M[], latest: number, on: string) {
  if (months.length < 4) return null;
  const idx = (arr: M[], f: (a: M, b: M) => boolean) => arr.reduce((best, x, i) => (f(x, arr[best]) ? i : best), 0);
  const low = idx(months, (a, b) => a.v < b.v);
  const recentCut = Math.max(low + 1, months.length - 8); // leave the latest stretch out of the "past" peak
  const afterLow = months.slice(low + 1, recentCut);
  const peakI = afterLow.length ? low + 1 + idx(afterLow, (a, b) => a.v > b.v) : -1;
  const afterPeak = peakI >= 0 ? months.slice(peakI + 1) : [];
  const dipI = afterPeak.length ? peakI + 1 + idx(afterPeak, (a, b) => a.v < b.v) : -1;
  const marks = [
    { k: "Low", m: months[low] },
    ...(peakI >= 0 ? [{ k: "First peak", m: months[peakI] }] : []),
    ...(dipI >= 0 && dipI !== months.length - 1 ? [{ k: "Dip", m: months[dipI] }] : []),
  ];
  const t3 = { lo: Math.round(latest + 1.5), hi: Math.round(latest + 2.5), by: addDays(todayKey(), 90) };
  const t6 = { lo: Math.round(latest + 3.5), hi: Math.round(latest + 5.5), by: addDays(todayKey(), 182) };
  return { marks, t3, t6 };
}

export default function Vo2Card({ months, latest, on, best }: { months: M[]; latest: number; on: string; best?: number }) {
  const story = vo2Story(months, latest, on);
  const w = 640, h = 190, pad = 28;
  const pts = months.map((x) => x.v);
  const t6hi = story ? story.t6.hi : latest;
  const lo = Math.floor(Math.min(...pts) - 1), hi = Math.ceil(Math.max(...pts, t6hi) + 1);
  const n = months.length + 6; // room for the next 6 months
  const x = (i: number) => pad + (i / (n - 1)) * (w - 2 * pad);
  const y = (v: number) => pad / 2 + (1 - (v - lo) / (hi - lo)) * (h - pad * 1.5);
  const path = pts.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("");
  const last = months.length - 1;
  return (
    <div className="card vo2card">
      <header><h2>VO2 max</h2><small>Cardio fitness, mL/kg/min, from Apple Watch</small></header>
      <div className="vo2top">
        <div className="big">{latest.toFixed(1)}<span>now · {fmtDay(on)}</span></div>
        {best && latest >= best - 0.2 ? <div className="pill">At your best</div> : null}
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} role="img" aria-label="VO2 max by month with targets">
        {story ? (
          <>
            <rect x={x(last + 3) - 6} y={y(story.t3.hi)} width="12" height={Math.max(y(story.t3.lo) - y(story.t3.hi), 4)} rx="6" fill="var(--sage)" opacity=".55" />
            <rect x={x(last + 6) - 6} y={y(story.t6.hi)} width="12" height={Math.max(y(story.t6.lo) - y(story.t6.hi), 4)} rx="6" fill="var(--sage)" opacity=".8" />
            <path d={`M${x(last)} ${y(latest)} L${x(last + 3)} ${y((story.t3.lo + story.t3.hi) / 2)} L${x(last + 6)} ${y((story.t6.lo + story.t6.hi) / 2)}`} fill="none" stroke="var(--sage)" strokeWidth="2" strokeDasharray="5 5" />
            <text x={x(last + 3)} y={y(story.t3.hi) - 6} textAnchor="middle" className="vlab">3 mo</text>
            <text x={x(last + 6)} y={y(story.t6.hi) - 6} textAnchor="middle" className="vlab">6 mo</text>
            {story.marks.map((mk) => {
              const i = months.indexOf(mk.m);
              return (
                <g key={mk.k}>
                  <circle cx={x(i)} cy={y(mk.m.v)} r="4" fill="#fff" stroke="var(--accent-deep)" strokeWidth="2" />
                  <text x={x(i)} y={mk.k === "First peak" ? y(mk.m.v) - 9 : y(mk.m.v) + 17} textAnchor="middle" className="vlab">{mk.m.v.toFixed(1)}</text>
                </g>
              );
            })}
          </>
        ) : null}
        <path d={path} fill="none" stroke="var(--accent-deep)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(last)} cy={y(latest)} r="5.5" fill="var(--accent-deep)" />
        <text x={x(0)} y={h - 2} className="vlab">{label(months[0].m)}</text>
        <text x={x(last)} y={h - 2} textAnchor="middle" className="vlab">Now</text>
      </svg>
      {story ? (
        <ul className="vo2story">
          {story.marks.map((mk) => <li key={mk.k}><b>{mk.k}:</b> {mk.m.v.toFixed(1)} in {label(mk.m.m)}</li>)}
          <li><b>Now:</b> {latest.toFixed(1)} on {fmtDay(on)}</li>
          <li className="goal"><b>In 3 months:</b> aim for {story.t3.lo} to {story.t3.hi} by {fmtDay(story.t3.by, { month: "short", year: "numeric" })}</li>
          <li className="goal"><b>In 6 months:</b> aim for {story.t6.lo} to {story.t6.hi} by {fmtDay(story.t6.by, { month: "short", year: "numeric" })}</li>
        </ul>
      ) : null}
      <p className="vo2how"><b>How:</b> 3 to 4 runs a week, with one interval session and one long easy run. Losing weight toward 180 lb also raises it, since VO2 max is measured per kilogram.</p>
      <p className="vo2note">Your Apple Watch only updates VO2 max after an outdoor walk or run with GPS, so treadmill weeks won't move it.</p>
    </div>
  );
}
