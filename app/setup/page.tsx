import { cookies } from "next/headers";
import SetupForm from "@/components/SetupForm";
import { config } from "@/lib/config";
import { getPrefs } from "@/lib/prefs";
import { getPlace } from "@/lib/location";

export const dynamic = "force-dynamic";
export const metadata = { title: "Set up your dashboard" };

export default async function SetupPage() {
  const [prefs, place, c] = await Promise.all([getPrefs(), getPlace(), cookies()]);
  const theme = c.get("dash_theme")?.value || config.theme;
  return (
    <main className="page-narrow">
      <div className="card setupcard">
        <header><h2><span className="ic">✦</span>Make it yours</h2></header>
        <p className="muted">Three quick things and you're done.</p>
        <SetupForm init={{ name: prefs.name, place: place.fromDevice ? { lat: place.lat, lon: place.lon, label: place.label } : undefined, theme, cal: prefs.calUrl, album: prefs.albumUrl }} />
      </div>
    </main>
  );
}
