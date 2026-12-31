import { cookies } from "next/headers";
import { config } from "./config";

export type Place = { lat: number; lon: number; label: string; fromDevice: boolean };
export const LOC_COOKIE = "dash_loc";

// The screen's own location, saved by the weather tile after the browser's location prompt.
// Falls back to the configured city.
export async function getPlace(): Promise<Place> {
  const raw = (await cookies()).get(LOC_COOKIE)?.value;
  if (raw) {
    try {
      const v = JSON.parse(decodeURIComponent(raw));
      const lat = Number(v.lat), lon = Number(v.lon);
      if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
        return { lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100, label: String(v.label || "Your location").slice(0, 40), fromDevice: true };
      }
    } catch { /* use the default */ }
  }
  return { ...config.location, fromDevice: false };
}
