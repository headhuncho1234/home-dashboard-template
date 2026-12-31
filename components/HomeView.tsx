import ClipStrip from "@/components/ClipStrip";
import TaskChecks from "@/components/TaskChecks";
import LocalTodos from "@/components/LocalTodos";
import AutoRefresh from "@/components/AutoRefresh";
import Dock from "@/components/Dock";
import Clock from "@/components/Clock";
import Icon from "@/components/Icon";
import SnapButton from "@/components/SnapButton";
import { getBlink, type BlinkCamera, type BlinkClip, type BlinkState } from "@/lib/blink/client";
import { personalAllowed, lockedReason } from "@/lib/access";
import { config } from "@/lib/config";
import { getPrefs } from "@/lib/prefs";
import { getDigest, type Digest } from "@/lib/digest";
import type { Result } from "@/lib/result";
import { supabaseConfigured } from "@/lib/supabase";


// Demo media points at public sample pictures; real media goes through the gated proxy.
const media = (p: string) => (p.startsWith("/sun/") ? p : `/api/blink/media?p=${encodeURIComponent(p)}`);
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { timeZone: config.timezone, hour: "numeric", minute: "2-digit" });

export default async function HomeView({ demo = false }: { demo?: boolean }) {
  const [blink, digest] = demo ? [sampleBlink(), { ok: false, reason: "Sample page" } as Result<Digest>] : await Promise.all([
    personalAllowed && supabaseConfigured ? getBlink().catch((e) => ({ state: "error", reason: (e as Error).message }) as BlinkState) : Promise.resolve({ state: "off" } as BlinkState),
    getDigest(),
  ]);
  const prefs = await getPrefs();
  const armedNets = blink.state === "ok" ? blink.networks : [];

  return (
    <>
    <main className="stage home">
      <AutoRefresh minutes={3} />
      <header className="card homehead">
        <Clock tz={prefs.tz} name={prefs.name} compact />
        <h1>Home <em>&amp;</em> inbox</h1>
        <div className="nets">
          {armedNets.map((n) => <span key={n.id} className={`pill ${n.armed ? "on" : ""}`}>{n.name}: {n.armed ? "armed" : "disarmed"}</span>)}
          <a className="pill link" href="/">Today</a>
        </div>
      </header>

      <section className="homegrid">
        <div className="card cams">
          <header><h2><span className="ic"><Icon name="camera" size={18} /></span>Cameras</h2><small>Latest snapshot from each camera</small></header>
          <Cameras blink={blink} />
        </div>

        {digest.ok || demo ? (
          <div className="side">
            <Inbox digest={digest} />
            <div className="duo">
              <Todos digest={digest} />
              <ClaudeTasks digest={digest} />
            </div>
          </div>
        ) : (
          <div className="side">
            <div className="card">
              <header><h2><span className="ic"><Icon name="check" size={18} /></span>To-dos</h2><small>Saved on this screen</small></header>
              <LocalTodos />
            </div>
          </div>
        )}

        <div className="card clips">
          <header><h2><span className="ic"><Icon name="camera" size={18} /></span>Motion today</h2><small>{blink.state === "ok" && blink.clips.length > 4 ? `${blink.clips.length} clips · swipe for more` : "Last 24 hours"}</small></header>
          <Clips blink={blink} />
        </div>
      </section>
      <footer className="foot" aria-hidden="true" />
    </main>
    <Dock active="/home" />
    </>
  );
}

function Empty({ what, how }: { what: string; how: React.ReactNode }) {
  return <div className="empty"><b>{what}</b><span>{how}</span></div>;
}

function Cameras({ blink }: { blink: BlinkState }) {
  if (!personalAllowed || !supabaseConfigured) return <Empty what="Blink cameras" how={<>See snapshots from your Blink cameras. <a className="btn connectbtn" href="/connect/cameras">Connect</a></>} />;
  if (blink.state === "off") return <Empty what="Connect Blink" how={<>Open <a href="/blink">the Blink page</a> on this screen to sign in.</>} />;
  if (blink.state === "error") return <Empty what="Blink isn't answering" how={<>{blink.reason}. <a href="/blink">Sign in again</a>.</>} />;
  if (!blink.cameras.length) return <Empty what="No cameras" how="Blink didn't list any cameras on this account." />;
  return (
    <div className="camgrid">
      {blink.cameras.slice(0, 6).map((c) => <Cam key={`${c.kind}-${c.id}`} c={c} armed={blink.armed[c.network_id]} />)}
    </div>
  );
}

function Cam({ c, armed }: { c: BlinkCamera; armed?: boolean }) {
  return (
    <figure className="cam">
      {c.thumb ? <img src={media(c.thumb)} alt={c.name} loading="lazy" /> : <div className="nothumb">No snapshot yet</div>}
      <figcaption>
        <b>{c.name}</b>
        <span>{!c.online ? "Offline" : armed ? "Armed" : "Disarmed"}{c.battery && c.battery !== "ok" ? ` · battery ${c.battery}` : ""}</span>
        {c.online && <SnapButton kind={c.kind} network={c.network_id} camera={c.id} />}
      </figcaption>
    </figure>
  );
}

function Clips({ blink }: { blink: BlinkState }) {
  if (blink.state !== "ok") return <p className="muted">Clips show once Blink is connected.</p>;
  if (!blink.clips.length) return <p className="muted">No motion in the last 24 hours.</p>;
  return (
    <ClipStrip
      clips={blink.clips.map((m: BlinkClip) => ({
        id: m.id,
        camera: m.camera,
        time: clock(m.at),
        src: media(m.media),
        poster: m.thumb ? media(m.thumb) : null,
      }))}
    />
  );
}

function DigestEmpty({ r }: { r: Result<Digest> }) {
  return r.ok ? null : <Empty what="Not yet" how={r.reason} />;
}

function Inbox({ digest }: { digest: Result<Digest> }) {
  return (
    <div className="card inbox">
      <header>
        <h2><span className="ic"><Icon name="mail" size={18} /></span>Important email</h2>
        <small>{digest.ok ? `Updated ${clock(digest.data.created_at)}` : "Morning digest"}</small>
      </header>
      {digest.ok ? (
        <>
          {digest.data.summary && <p className="sum">{digest.data.summary}</p>}
          {digest.data.email.length ? (
            <ul className="mails scrolly" data-noswipe>
              {digest.data.email.map((e, i) => (
                <li key={i}>
                  <div><b>{e.from}</b>{e.needs_reply && <span className="pill">Reply</span>}</div>
                  <span className="subj">{e.subject}</span>
                  {e.why && <small>{e.why}</small>}
                </li>
              ))}
            </ul>
          ) : <p className="muted">Nothing important this morning.</p>}
        </>
      ) : <DigestEmpty r={digest} />}
    </div>
  );
}

function Todos({ digest }: { digest: Result<Digest> }) {
  return (
    <div className="card">
      <header><h2><span className="ic"><Icon name="check" size={18} /></span>To-dos</h2></header>
      {digest.ok ? (
        digest.data.todos.length ? (
          <TaskChecks
            className="todochecks scrolly"
            storeKey={`todos-${digest.data.date}`}
            items={digest.data.todos.map((t, i) => ({ id: `${i}-${t.title}`, name: t.title, sub: t.due, done: t.done }))}
          />
        ) : <p className="muted">Nothing due today.</p>
      ) : <DigestEmpty r={digest} />}
    </div>
  );
}

function ClaudeTasks({ digest }: { digest: Result<Digest> }) {
  return (
    <div className="card">
      <header><h2><span className="ic"><Icon name="spark" size={18} /></span>Tasks</h2></header>
      {digest.ok ? (
        digest.data.claude.length ? (
          <ul className="ctasks scrolly" data-noswipe>
            {digest.data.claude.map((t, i) => (
              <li key={i}><b>{t.title}</b><span className={`pill ${/need|you|review/i.test(t.state) ? "hot" : ""}`}>{t.state}</span>{t.note && <small>{t.note}</small>}</li>
            ))}
          </ul>
        ) : <p className="muted">No open tasks.</p>
      ) : <DigestEmpty r={digest} />}
    </div>
  );
}

function sampleBlink(): BlinkState {
  const names = ["Backyard", "Laundry Room", "Front of house", "Driveway", "Back Door", "Front Door"];
  const now = Date.now();
  return {
    state: "ok",
    networks: [{ id: 1, name: "Home", armed: true }],
    armed: { 1: true },
    cameras: names.map((name, i) => ({ id: i + 1, name, network_id: 1, kind: "camera", thumb: i % 2 ? "/sun/sunset.jpg" : "/sun/sunrise.jpg", online: true, battery: "ok" })),
    clips: Array.from({ length: 9 }, (_, i) => ({ id: 100 + i, camera: names[i % 6], at: new Date(now - i * 47 * 60_000).toISOString(), media: "/sun/none.mp4", thumb: i % 2 ? "/sun/sunrise.jpg" : "/sun/sunset.jpg" })),
  } as BlinkState;
}
