import { config } from "./config";
import type { Place } from "./location";
import { fetchWithTimeout, type Result } from "./result";

export type Weather = {
  now: {
    temp: number;
    feelsLike: number;
    humidity: number;
    dewPoint: number;
    windMph: number;
    code: number;
  };
  today: { high: number; low: number; sunrise: string; sunset: string; rainChance: number };
  hours: { time: string; temp: number; rainChance: number; code: number }[];
  days: { date: string; high: number; low: number; code: number; rainChance: number }[];
};

export async function getWeather(place?: Place): Promise<Result<Weather>> {
  const { lat, lon } = place ?? config.location;
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current:
      "temperature_2m,apparent_temperature,relative_humidity_2m,dew_point_2m,wind_speed_10m,weather_code",
    hourly: "temperature_2m,precipitation_probability,weather_code",
    daily:
      "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max",
    temperature_unit: "fahrenheit",
    wind_speed_unit: "mph",
    timezone: "auto", // the place's own time zone, so sunrise and hours read local
    forecast_days: "7",
  });
  try {
    const res = await fetchWithTimeout(`https://api.open-meteo.com/v1/forecast?${params}`, {
      next: { revalidate: 600 },
    });
    if (!res.ok) return { ok: false, reason: `Weather service answered ${res.status}` };
    const j = await res.json();
    const c = j.current;
    const d = j.daily;
    const nowIdx = Math.max(
      0,
      (j.hourly.time as string[]).findIndex((t) => t >= (c.time as string).slice(0, 13)),
    );
    const hours = (j.hourly.time as string[]).slice(nowIdx, nowIdx + 13).map((time, i) => ({
      time,
      temp: j.hourly.temperature_2m[nowIdx + i],
      rainChance: j.hourly.precipitation_probability[nowIdx + i] ?? 0,
      code: j.hourly.weather_code[nowIdx + i],
    }));
    const days = (d.time as string[]).map((date, i) => ({
      date,
      high: d.temperature_2m_max[i],
      low: d.temperature_2m_min[i],
      code: d.weather_code[i],
      rainChance: d.precipitation_probability_max[i] ?? 0,
    }));
    return {
      ok: true,
      data: {
        now: {
          temp: c.temperature_2m,
          feelsLike: c.apparent_temperature,
          humidity: c.relative_humidity_2m,
          dewPoint: c.dew_point_2m,
          windMph: c.wind_speed_10m,
          code: c.weather_code,
        },
        today: {
          high: d.temperature_2m_max[0],
          low: d.temperature_2m_min[0],
          sunrise: d.sunrise[0],
          sunset: d.sunset[0],
          rainChance: d.precipitation_probability_max[0] ?? 0,
        },
        hours,
        days,
      },
    };
  } catch {
    return { ok: false, reason: "Couldn't reach the weather service" };
  }
}

// WMO weather codes, as Open-Meteo reports them.
export function describe(code: number): { label: string; kind: Kind } {
  if (code === 0) return { label: "Clear", kind: "clear" };
  if (code <= 2) return { label: "Partly cloudy", kind: "partly" };
  if (code === 3) return { label: "Overcast", kind: "cloud" };
  if (code === 45 || code === 48) return { label: "Fog", kind: "fog" };
  if (code >= 51 && code <= 57) return { label: "Drizzle", kind: "rain" };
  if (code >= 61 && code <= 67) return { label: "Rain", kind: "rain" };
  if (code >= 71 && code <= 77) return { label: "Snow", kind: "snow" };
  if (code >= 80 && code <= 82) return { label: "Showers", kind: "rain" };
  if (code >= 85 && code <= 86) return { label: "Snow showers", kind: "snow" };
  if (code >= 95) return { label: "Thunderstorms", kind: "storm" };
  return { label: "—", kind: "cloud" };
}
export type Kind = "clear" | "partly" | "cloud" | "fog" | "rain" | "snow" | "storm";
