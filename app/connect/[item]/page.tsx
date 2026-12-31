import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Copy, SaveLink, SetupDb } from "@/components/ConnectBits";
import { personalAllowed } from "@/lib/access";
import { OWN_COPY_URL } from "@/lib/config";
import { healthSecret } from "@/lib/ownkeys";
import { getPrefs } from "@/lib/prefs";
import { sb, supabaseConfigured } from "@/lib/supabase";

// Plain, step-by-step "how to connect this" pages, one for each card that isn't set up yet.
export const dynamic = "force-dynamic";
export const metadata = { title: "Connect" };

const titles: Record<string, string> = { calendar: "Connect your calendar", photos: "Show your photos", health: "Connect Apple Health", cameras: "Connect Blink cameras", digest: "Morning email digest" };

async function tablesReady() {
  if (!supabaseConfigured) return false;
  try { return (await sb("health_exports?select=id&limit=1")).ok; } catch { return false; }
}

export default async function ConnectPage({ params }: { params: Promise<{ item: string }> }) {
  const { item } = await params;
  if (!titles[item]) notFound();
  const prefs = await getPrefs();
  const own = personalAllowed && supabaseConfigured; // her own copy, with her own database and password
  const ready = own ? await tablesReady() : false;
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;

  return (
    <main className="page-narrow">
      <div className="card setupcard connect">
        <header><h2><span className="ic">✦</span>{titles[item]}</h2><a className="pill link" href="/">‹ Back</a></header>

        {item === "calendar" ? (
          <>
            <p>Your calendar's events show on the dashboard. You copy a link from your calendar once and paste it here.</p>
            <h3>On iPhone or iPad (iCloud calendar)</h3>
            <ol>
              <li>Open the <b>Calendar</b> app and tap <b>Calendars</b> at the bottom.</li>
              <li>Tap the <b>ⓘ</b> next to the calendar you want.</li>
              <li>Turn on <b>Public Calendar</b>, then tap <b>Share Link…</b> and <b>Copy</b>.</li>
              <li>Come back here, paste it below and tap <b>Save</b>.</li>
            </ol>
            <h3>On Google Calendar</h3>
            <ol>
              <li>On a computer, open Google Calendar, then the ⚙ gear › <b>Settings</b>.</li>
              <li>On the left, click your calendar's name, then scroll to <b>Secret address in iCal format</b> and copy it.</li>
              <li>Paste it below and tap <b>Save</b>.</li>
            </ol>
            <p className="muted">Keep this link to yourself: anyone who has it can read that calendar. It's saved on this screen only.</p>
            <SaveLink cookie="dash_cal" placeholder="Paste your calendar link" current={prefs.calUrl} />
          </>
        ) : null}

        {item === "photos" ? (
          <>
            <p>A different photo from your album shows each day.</p>
            <ol>
              <li>On your iPhone, open <b>Photos</b> › <b>Albums</b>, tap <b>+</b> › <b>New Shared Album</b>, and add the photos you love.</li>
              <li>Open the album, tap the <b>people icon</b> at the top, and turn on <b>Public Website</b>.</li>
              <li>Tap <b>Share Link</b> › <b>Copy</b>, then paste it below and tap <b>Save</b>.</li>
            </ol>
            <p className="muted">Anyone with that link can see those photos, so only put in photos you're happy to share.</p>
            <SaveLink cookie="dash_album" placeholder="https://www.icloud.com/sharedalbum/#…" current={prefs.albumUrl} />
          </>
        ) : null}

        {item === "health" || item === "cameras" ? (
          !own ? (
            <>
              <p>{item === "health" ? "Sleep, steps and workouts come from Apple Health." : "Camera snapshots come from your Blink account."} To keep this private, it needs <b>your own copy</b> of the dashboard, with your own password and your own database. Nobody else can see it.</p>
              <h3>Make your own copy (about 10 minutes, free)</h3>
              <ol>
                <li>Tap <a href={OWN_COPY_URL} target="_blank" rel="noopener noreferrer"><b>Make my own copy</b></a>. It opens Vercel, a free website host.</li>
                <li>Sign up with <b>Continue with GitHub</b>. If you don't have GitHub, it walks you through making a free account.</li>
                <li>When it asks for <b>DASH_ACCESS_KEY</b>, make up a password for your dashboard and type it in. Write it down.</li>
                <li>When it asks to add <b>Supabase</b>, tap <b>Add</b> or <b>Create</b> and pick the <b>free</b> plan. That's your private database.</li>
                <li>Tap <b>Deploy</b> and wait about 2 minutes. When you see confetti, open your new site.</li>
                <li>Type your password and do the short Make it yours screen. Then tap <b>Connect</b> on this card again, on your new site.</li>
              </ol>
              <p className="muted">Bills you typed on this link stay here. Your own copy starts fresh.</p>
              <a className="btn" href={OWN_COPY_URL} target="_blank" rel="noopener noreferrer">Make my own copy</a>
            </>
          ) : !ready ? (
            <>
              <p>Your database is connected but needs its tables. Tap the button once.</p>
              <SetupDb />
            </>
          ) : item === "health" ? (
            <>
              <p>The <b>Health Auto Export</b> app sends your Apple Health data here every day. The app is free to download; sending automatically needs its <b>Premium</b> upgrade ($1.99 a month, $6.99 a year or $24.99 once, on the US App Store).</p>
              <ol>
                <li>On your iPhone, get <b>Health Auto Export – JSON+CSV</b> from the App Store and allow it to read Health.</li>
                <li>Tap <b>Automations</b> › <b>+</b> › <b>REST API</b>.</li>
                <li>For <b>URL</b>, copy and paste: <Copy label="URL" value={`${origin}/api/health`} /></li>
                <li>Tap <b>Headers</b> › <b>+</b>. Key: <Copy label="Key" value="Authorization" /> Value: <Copy label="Value" value={`Bearer ${healthSecret()}`} /></li>
                <li>Set <b>Data Type</b> to <b>Health Metrics</b>, <b>Format</b> to <b>JSON</b>, and <b>Sync Cadence</b> to daily. Turn it on and tap <b>Save</b>.</li>
                <li>Make one more the same way with <b>Data Type</b> set to <b>Workouts</b>.</li>
              </ol>
              <p className="muted">Want your full history too? In the Health app, tap your picture › <b>Export All Health Data</b>, then on the dashboard tap <b>Import Health history</b> on the Health card and pick the file.</p>
            </>
          ) : (
            <>
              <p>Sign in to Blink once on this screen. Your password is used once and never saved; only a sign-in token is kept, locked with your dashboard password.</p>
              <a className="btn" href="/blink">Sign in to Blink</a>
              <p className="muted">Blink sends a code by text or email. Snapshots then show on the Home page (tap the clock).</p>
            </>
          )
        ) : null}

        {item === "digest" ? (
          <>
            <p>The morning digest (important email, to-dos and tasks each morning) comes from a Claude routine that reads your email. It needs your own Claude account, so it isn't part of this dashboard on its own.</p>
            <p>You can skip it. Without it, the dashboard shows your reading list instead, and the Home page has a to-do list that saves on this screen.</p>
          </>
        ) : null}
      </div>
    </main>
  );
}
