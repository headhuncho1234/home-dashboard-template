import type { Kind } from "@/lib/weather";

// Thin line icons, drawn here so the dashboard has no icon font or emoji.
export default function WeatherIcon({ kind, size = 32 }: { kind: Kind; size?: number }) {
  const s = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const cloud = <path {...s} d="M8 19h9.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.4 12.2 3.5 3.5 0 0 0 8 19z" />;
  const sun = (
    <g {...s}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </g>
  );
  let body: React.ReactNode;
  switch (kind) {
    case "clear": body = sun; break;
    case "partly":
      body = (
        <g>
          <g transform="translate(-3 -3) scale(.8)">{sun}</g>
          <path {...s} d="M10 20h8a3.5 3.5 0 0 0 .5-6.96A5 5 0 0 0 9 14.2 3 3 0 0 0 10 20z" />
        </g>
      );
      break;
    case "rain": body = <g>{cloud}<path {...s} d="M9 21.5l-.8 1.5M13 21.5l-.8 1.5M17 21.5l-.8 1.5" /></g>; break;
    case "snow": body = <g>{cloud}<path {...s} d="M9 22h.01M13 22h.01M17 22h.01" /></g>; break;
    case "storm": body = <g>{cloud}<path {...s} d="M13 19l-2 3h3l-2 3" /></g>; break;
    case "fog": body = <path {...s} d="M4 10h16M6 14h12M4 18h16" />; break;
    default: body = cloud;
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 26" aria-hidden="true">
      {body}
    </svg>
  );
}
