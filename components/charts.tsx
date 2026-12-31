// Small server-rendered SVG charts. No chart library, so the Echo Show only paints static SVG.

const hourLabel = (iso: string) => {
  const h = Number(iso.slice(11, 13));
  return h === 0 ? "12a" : h < 12 ? `${h}a` : h === 12 ? "12p" : `${h - 12}p`;
};

export function TempLine({ hours, width = 620, height = 150, fluid = false }: { hours: { time: string; temp: number; rainChance: number }[]; width?: number; height?: number; fluid?: boolean }) {
  if (hours.length < 2) return null;
  const pad = { l: 12, r: 12, t: 30, b: 26 };
  const temps = hours.map((h) => h.temp);
  const lo = Math.min(...temps) - 2, hi = Math.max(...temps) + 2;
  const x = (i: number) => pad.l + (i / (hours.length - 1)) * (width - pad.l - pad.r);
  const y = (t: number) => pad.t + (1 - (t - lo) / (hi - lo || 1)) * (height - pad.t - pad.b);
  const line = hours.map((h, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(h.temp).toFixed(1)}`).join("");
  const area = `${line}L${x(hours.length - 1)} ${height - pad.b}L${x(0)} ${height - pad.b}Z`;
  const base = height - pad.b;
  return (
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} width="100%" height={fluid ? undefined : height} role="img" aria-label="Temperature for the next hours">
      <defs>
        <linearGradient id="tl-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--accent)" stopOpacity="0.32" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {hours.map((h, i) => (h.rainChance >= 10 ? (
        <rect key={`r${i}`} x={x(i) - 5} width="10" rx="3" y={base - (h.rainChance / 100) * 34} height={(h.rainChance / 100) * 34} fill="var(--sky)" opacity="0.55" />
      ) : null))}
      <path d={area} fill="url(#tl-fill)" />
      <path d={line} fill="none" stroke="var(--accent-deep)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {hours.map((h, i) => (i % 3 === 0 ? (
        <g key={i}>
          <circle cx={x(i)} cy={y(h.temp)} r="4" fill="var(--card)" stroke="var(--accent-deep)" strokeWidth="2" />
          <text x={x(i)} y={y(h.temp) - 12} textAnchor="middle" className="cv">{Math.round(h.temp)}°</text>
          <text x={x(i)} y={height - 6} textAnchor="middle" className="cl">{i === 0 ? "Now" : hourLabel(h.time)}</text>
        </g>
      ) : null))}
    </svg>
  );
}

export function Bars({ data, max, goal, unit, height = 120 }: { data: { label: string; value: number; hi?: boolean }[]; max: number; goal?: number; unit?: string; height?: number }) {
  const w = 300, base = height - 22, top = 18;
  const bw = (w - 8) / data.length;
  const y = (v: number) => base - (Math.min(v, max) / max) * (base - top);
  return (
    <svg className="chart" viewBox={`0 0 ${w} ${height}`} width="100%" height={height} role="img" aria-label="Weekly bars">
      {goal !== undefined ? <line x1="0" x2={w} y1={y(goal)} y2={y(goal)} stroke="var(--accent-deep)" strokeDasharray="4 4" strokeWidth="1.2" opacity="0.6" /> : null}
      {data.map((d, i) => (
        <g key={i}>
          <rect x={4 + i * bw + bw * 0.18} width={bw * 0.64} y={y(d.value)} height={Math.max(2, base - y(d.value))} rx="6" fill={d.hi ? "var(--accent-deep)" : "var(--accent-soft)"} />
          {d.hi ? <text x={4 + i * bw + bw / 2} y={y(d.value) - 6} textAnchor="middle" className="cv">{d.value.toFixed(1)}{unit}</text> : null}
          <text x={4 + i * bw + bw / 2} y={height - 5} textAnchor="middle" className="cl">{d.label}</text>
        </g>
      ))}
    </svg>
  );
}

export function Ring({ value, max, size = 92, label, sub }: { value: number; max: number; size?: number; label: string; sub?: string }) {
  const r = size / 2 - 8, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, value / max));
  return (
    <svg className="ring" viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label={label}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent-wash)" strokeWidth="9" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent-deep)" strokeWidth="9" strokeLinecap="round"
        strokeDasharray={`${(c * f).toFixed(1)} ${c.toFixed(1)}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" dy="0.08em" textAnchor="middle" dominantBaseline="middle" className="rv">{label}</text>
      {sub ? <text x="50%" y="50%" dy="1.6em" textAnchor="middle" className="rl">{sub}</text> : null}
    </svg>
  );
}

export function Spark({ points, goal, height = 70 }: { points: number[]; goal?: number | null; height?: number }) {
  if (points.length < 2) return null;
  const w = 300, p = 6;
  const all = goal ? [...points, goal] : points;
  const lo = Math.min(...all) - 0.5, hi = Math.max(...all) + 0.5;
  const x = (i: number) => p + (i / (points.length - 1)) * (w - 2 * p);
  const y = (v: number) => p + (1 - (v - lo) / (hi - lo)) * (height - 2 * p);
  const d = points.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("");
  return (
    <svg className="chart" viewBox={`0 0 ${w} ${height}`} width="100%" height={height} role="img" aria-label="Weight trend">
      {goal ? <line x1="0" x2={w} y1={y(goal)} y2={y(goal)} stroke="var(--sage)" strokeDasharray="5 5" strokeWidth="1.5" /> : null}
      <path d={d} fill="none" stroke="var(--accent-deep)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(points.length - 1)} cy={y(points.at(-1)!)} r="4.5" fill="var(--accent-deep)" />
    </svg>
  );
}
