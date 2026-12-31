import AutoRefresh from "@/components/AutoRefresh";
import { Bars, Ring, Spark, TempLine } from "@/components/charts";
import Clock from "@/components/Clock";
import Icon from "@/components/Icon";
import Dock from "@/components/Dock";
import WeatherIcon from "@/components/WeatherIcon";
import { getCalendar, type CalEvent } from "@/lib/calendar";
import { config } from "@/lib/config";
import { addDays, daysBetween, fmtDay, todayKey } from "@/lib/dates";
import { hairCall } from "@/lib/hair";
import { getHealth, workoutLabel, type Health } from "@/lib/health";
import { getPhotoOfTheDay } from "@/lib/photos";
import { getTea } from "@/lib/feeds";
import { getDigest, type Digest } from "@/lib/digest";
import type { Result } from "@/lib/result";
import { describe, getWeather, type Weather } from "@/lib/weather";
import { getPlace, type Place } from "@/lib/location";
import LocateButton from "@/components/LocateButton";
import { sessionFor } from "@/lib/workouts";
import * as sample from "@/lib/sample";
import { getReading, type FeedResult } from "@/lib/feeds";
import { getVerse, getQuote, type DailyVerse } from "@/lib/verse";
import { budgetOnServer, getBudget, type Budget } from "@/lib/budget";
import { getPrefs } from "@/lib/prefs";
import BudgetCard from "@/components/BudgetCard";


const r = Math.round;
const hm = (iso: string) => new Date(`${iso}:00Z`).toLocaleTimeString("en-US", { timeZone: "UTC", hour: "numeric", minute: "2-digit" });
const wd = (key: string) => fmtDay(key, { weekday: "short" });

// The whole dashboard. demo swaps in made-up sample data for the personal cards (no real
// guests, calendar or health), so the layout can be shown or checked without the access key.
export default async function Dashboard({ demo = false }: { demo?: boolean }) {
  const [place, prefs] = await Promise.all([getPlace(), getPrefs()]);
  const tz = prefs.tz;
  const today = todayKey(new Date(), tz);
  const [weather, health, cal, photo] = demo
    ? await Promise.all([getWeather(place), Promise.resolve(sample.health(today)), Promise.resolve(sample.calendar(today)), Promise.resolve({ ok: false as const, reason: "Sample view" })])
    : await Promise.all([getWeather(place), getHealth(), getCalendar(7, { own: prefs.calUrl, tz }), getPhotoOfTheDay(today, prefs.albumUrl)]);
  const [verse, tea, digest, budget, reading] = await Promise.all([config.showVerse ? getVerse(today) : Promise.resolve(getQuote(today)), getTea().catch(() => []), demo ? Promise.resolve({ ok: false as const, reason: "Sample view" }) : getDigest(), demo ? Promise.resolve(sample.budget(today)) : getBudget(tz), getReading()]);
  const budgetMode = demo ? "demo" as const : budgetOnServer ? "server" as const : "local" as const;
  const photoSrc = photo.ok ? photo.data.url : "/sun/sunset.jpg";
  const caption = config.photoCaption || (photo.ok ? photo.data.caption : "") || (photo.ok ? "" : "");

  return (
    <>
    {photo.ok ? <div className="backdrop" style={{ backgroundImage: `url(${photo.data.url})` }} /> : null}
    <main className="stage">
      <AutoRefresh minutes={5} />

      <section className="top">
        <div className="card hello">
          <Cover href="/home" label="Open Home and inbox" />
          <Clock tz={tz} name={prefs.name} also={config.secondClock} />
        </div>
        <figure className="card photo mine">
          <img src={photoSrc} alt={caption || config.photoTitle} />
          {/^\d{4}-\d{2}-\d{2}$/.test(config.countSince) ? (
            <div className="together"><b>{daysBetween(config.countSince, today).toLocaleString("en-US")}</b><span>{config.countLabel}</span><small>since {fmtDay(config.countSince, { month: "short", day: "numeric", year: "numeric" })}</small></div>
          ) : null}
          <figcaption className="cap"><b>{config.photoTitle}</b>{caption ? <span>{caption}</span> : null}</figcaption>
          {!photo.ok && !demo ? <a className="btn connectbtn onphoto" href="/connect/photos">Add photos</a> : null}
        </figure>
        <div className="card sun">
          {weather.ok ? <Sun w={weather.data} /> : <Empty what="Sunrise and sunset" how={weather.reason} />}
        </div>
        <div className="card weather">
          <Cover href={forecastUrl(place)} label="Open the full forecast" />
          {weather.ok ? <WeatherNow w={weather.data} place={place} /> : <Empty what="Weather" how={weather.reason} />}
        </div>
      </section>

      <section className="kpis">
        <Kpis weather={weather} health={health} cal={cal} budget={budget} today={today} />
      </section>

      <section className="grid">
        <div className="card c-cal">
          {cal.ok ? <Cover href="calshow://" label="Open Calendar" /> : null}
          <header><h2><span className="ic"><Icon name="calendar" size={18} /></span>Coming up</h2><small /></header>
          {cal.ok ? <Agenda events={cal.data} today={today} /> : <Empty what="Your calendar" how={cal.reason === "Not connected yet" ? "See your events here." : cal.reason} connect="calendar" />}
        </div>

        <div className="card span2 c-bud">
          <header><h2><span className="ic"><Icon name="wallet" size={18} /></span>Bills &amp; budget</h2>{budget.ok && budget.data.bills.some((x) => x.status === "overdue") ? <span className="pill hot">Bill overdue</span> : <small>{budget.ok ? budget.data.monthLabel : budgetMode === "local" ? "Saved on this screen" : ""}</small>}</header>
          {budget.ok || budgetMode === "local" ? <BudgetCard b={budget.ok ? budget.data : undefined} mode={budgetMode} /> : <Empty what="Bills and budget" how={budget.reason} />}
        </div>

        <div className="card c-health">
          {health.ok ? <Cover href="x-apple-health://" label="Open Health" /> : null}
          <header><h2><span className="ic"><Icon name="heart" size={18} /></span>Health</h2><small>{health.ok ? "Apple Health" : ""}</small></header>
          {health.ok ? <HealthCard h={health.data} today={today} /> : <Empty what="Sleep, workouts, weight" how="From Apple Health on your iPhone." connect="health" />}
        </div>

        <div className="card">
          <Cover href={forecastUrl(place)} label="Open the 7-day forecast" />
          <header><h2><span className="ic"><Icon name="sun" size={18} /></span>This week</h2><small>{place.label}</small></header>
          {weather.ok ? <Week w={weather.data} /> : <Empty what="Weather and hair" how={weather.reason} />}
        </div>

        {digest.ok ? (
          <div className="card digest">
            <Cover href="/home" label="Open Inbox and cameras" />
            <header><h2><span className="ic"><Icon name="mail" size={18} /></span>Morning digest</h2><small>{clockOf(digest.data.created_at, tz)}</small></header>
            <DigestCard d={digest.data} />
          </div>
        ) : (
          <div className="card">
            <Cover href="/reading" label="Open the reading list" />
            <header><h2><span className="ic"><Icon name="book" size={18} /></span>Reading</h2><small>Top stories</small></header>
            <Reading feeds={reading} />
          </div>
        )}

        <div className={`card verse${photo.ok ? " withphoto" : ""}`}>
          {photo.ok ? <div className="vbg" style={{ backgroundImage: `url(${photo.data.url})` }} /> : null}
          <Cover href={verse.link} label="Read today's verse" />
          <header><h2><span className="ic"><Icon name="book" size={18} /></span>{config.showVerse ? "Verse of the day" : "Quote of the day"}</h2><small>{config.showVerse ? "WEB" : ""}</small></header>
          <Verse v={verse} />
        </div>

        <div className="card">
          <Cover href="/workout" label="Open this week's training plan" />
          <Workout today={today} health={health} />
        </div>
      </section>

      <footer className="foot" aria-hidden="true" />
    </main>
    <Dock active="/" tea={[...(digest.ok ? digest.data.tea.map((t) => ({ title: t.headline, link: t.url, kind: "trend" as const, outlet: t.source, blurb: t.blurb })) : []), ...tea]} />
    </>
  );
}

const clockOf = (iso: string, tz: string) => new Date(iso).toLocaleTimeString("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" });

function Reading({ feeds }: { feeds: FeedResult[] }) {
  const items = feeds.flatMap((f) => (f.result.ok ? [{ label: f.feed.label, a: f.result.data[0] }] : [])).slice(0, 3);
  if (!items.length) return <Empty what="Reading list" how="Couldn't load right now" />;
  return (
    <ul className="reading">
      {items.map(({ label, a }) => (
        <li key={label}><a href={a.link} target="_blank" rel="noopener noreferrer"><span className="s">{label.toUpperCase()}{a.source ? ` · ${a.source}` : ""}</span><span className="t">{a.title}</span></a></li>
      ))}
    </ul>
  );
}

function DigestCard({ d }: { d: Digest }) {
  const replies = d.email.filter((e) => e.needs_reply).length;
  const open = d.todos.filter((t) => !t.done).length;
  return (
    <div className="dg">
      {d.summary ? <p className="dg-sum">{d.summary}</p> : null}
      <div className="dg-counts">
        <span><b>{d.email.length}</b> email{d.email.length === 1 ? "" : "s"}{replies ? ` · ${replies} to answer` : ""}</span>
        <span><b>{open}</b> to-do{open === 1 ? "" : "s"}</span>
        <span><b>{d.claude.length}</b> task{d.claude.length === 1 ? "" : "s"}</span>
      </div>
      <ul className="dg-mail">
        {d.email.slice(0, 2).map((e, i) => <li key={i}><b>{e.from}</b><span>{e.subject}</span></li>)}
      </ul>
    </div>
  );
}

function Empty({ what, how, connect }: { what: string; how: React.ReactNode; connect?: string }) {
  return <div className="empty"><b>{what}</b><span>{how}</span>{connect ? <a className="btn connectbtn" href={`/connect/${connect}`}>Connect</a> : null}</div>;
}

function WeatherNow({ w, place }: { w: Weather; place: Place }) {
  const d = describe(w.now.code);
  return (
    <>
      <div className="now">
        <div className="t">{r(w.now.temp)}°</div>
        <div className="c"><span style={{ color: "var(--accent-deep)" }}><WeatherIcon kind={d.kind} size={26} /></span>{d.label}</div>
        <div className="m">
          <span>H {r(w.today.high)}° · L {r(w.today.low)}° · feels {r(w.now.feelsLike)}°</span>
          <span>Humidity {r(w.now.humidity)}% · wind {r(w.now.windMph)} mph</span>
        </div>
      </div>
      <div className="chart-wrap">
        <div className="cap"><span>Next 12 hours</span><LocateButton hasLocation={place.fromDevice} label={place.label} /></div>
        <TempLine hours={w.hours} width={440} height={150} fluid />
      </div>
    </>
  );
}

function Sun({ w }: { w: Weather }) {
  return (
    <div className="sunpair">
      <div className="sunhalf" style={{ backgroundImage: "url(/sun/sunrise.jpg)" }}>
        <span className="k">SUNRISE</span>
        <b>{hm(w.today.sunrise).replace(/\s*[AP]M$/, "")}<small>{/PM$/.test(hm(w.today.sunrise)) ? "PM" : "AM"}</small></b>
      </div>
      <div className="sunhalf" style={{ backgroundImage: "url(/sun/sunset.jpg)" }}>
        <span className="k">SUNSET</span>
        <b>{hm(w.today.sunset).replace(/\s*[AP]M$/, "")}<small>{/AM$/.test(hm(w.today.sunset)) ? "AM" : "PM"}</small></b>
      </div>
    </div>
  );
}

function Verse({ v }: { v: DailyVerse }) {
  return (
    <figure className="vtext">
      {v.text ? <blockquote>{v.text}</blockquote> : <blockquote className="ref-only">Tap to read today's verse</blockquote>}
      <figcaption>{v.reference}</figcaption>
    </figure>
  );
}

function Kpis({ weather, health, cal, budget, today }: { weather: Result<Weather>; health: Result<Health>; cal: Result<CalEvent[]>; budget: Result<Budget>; today: string }) {
  const tiles: { icon: string; label: string; value: React.ReactNode; sub: string; tone?: "up" | "down"; href?: string }[] = [];
  tiles.push(weather.ok
    ? { icon: "sun", label: "Today", value: <>{r(weather.data.today.high)}°<small>high</small></>, sub: `Low ${r(weather.data.today.low)}° · ${describe(weather.data.now.code).label}` }
    : { icon: "sun", label: "Today", value: "—", sub: "Weather isn't loading" });
  const nextBill = budget.ok ? budget.data.bills.find((x) => !x.paid) : undefined;
  tiles.push(nextBill
    ? { icon: "wallet", label: "Next bill", value: <>{nextBill.inDays < 0 ? "Late" : nextBill.inDays === 0 ? "Today" : <>{nextBill.inDays}<small>{nextBill.inDays === 1 ? "day" : "days"}</small></>}</>, sub: `${nextBill.name} · ${nextBill.amount.toLocaleString("en-US", { style: "currency", currency: "USD" })}`, tone: nextBill.inDays < 0 ? "down" : undefined }
    : budget.ok
      ? { icon: "wallet", label: "Next bill", value: "—", sub: budget.data.bills.length ? "All paid this month" : "No bills added" }
      : weather.ok
        ? { icon: "drop", label: "Rain chance", value: <>{r(weather.data.today.rainChance)}<small>%</small></>, sub: weather.data.today.rainChance >= 50 ? "Bring an umbrella" : "Looks dry" }
        : { icon: "drop", label: "Rain chance", value: "—", sub: "Weather isn't loading" });
  const mins = health.ok ? health.data.workoutsToday.reduce((a, w) => a + w.minutes, 0) : 0;
  tiles.push(health.ok
    ? { icon: "heart", label: "Moved today", value: <>{r(mins)}<small>min</small></>, sub: mins ? `${health.data.workoutsToday.length} workout${health.data.workoutsToday.length === 1 ? "" : "s"} logged` : "No workout logged yet", tone: mins ? "up" : undefined }
    : { icon: "heart", label: "Moved today", value: "—", sub: "Tap to connect", href: "/connect/health" });
  tiles.push(health.ok && health.data.sleep
    ? { icon: "moon", label: "Sleep last night", value: <>{health.data.sleep.hours.toFixed(1)}<small>hr</small></>, sub: avgSub(health.data) }
    : { icon: "moon", label: "Sleep last night", value: "—", sub: "Tap to connect", href: "/connect/health" });
  const toGoal = health.ok && health.data.weight && health.data.goalLb !== null ? health.data.weight.lb - health.data.goalLb : undefined;
  const upcoming = cal.ok ? cal.data.find((e) => e.day > today || (e.day === today && !e.allDay && e.ts > Date.now())) : undefined;
  tiles.push(toGoal !== undefined
    ? { icon: "scale", label: "To goal weight", value: <>{Math.abs(toGoal).toFixed(1)}<small>lb</small></>, sub: paceSub(health.ok ? health.data : undefined, today) ?? deltaSub(health.ok ? health.data : undefined), tone: deltaTone(health.ok ? health.data : undefined) }
    : upcoming
      ? { icon: "calendar", label: "Next up", value: <>{upcoming.day === today ? upcoming.start : fmtDay(upcoming.day, { weekday: "short" })}</>, sub: upcoming.title }
      : { icon: "calendar", label: "Next up", value: "—", sub: cal.ok ? "Nothing coming up" : "Tap to connect", ...(cal.ok ? {} : { href: "/connect/calendar" }) });
  const todays = cal.ok ? cal.data.filter((e) => e.day === today) : [];
  tiles.push(cal.ok
    ? { icon: "calendar", label: "Events today", value: <>{todays.length}<small>{todays.length === 1 ? "event" : "events"}</small></>, sub: todays.find((e) => !e.allDay)?.title ?? "Nothing timed today" }
    : { icon: "calendar", label: "Events today", value: "—", sub: "Tap to connect", href: "/connect/calendar" });

  return (
    <>
      {tiles.map((t) => (
        <div key={t.label} className="card kpi">
          {t.href ?? kpiHref(t.icon) ? <Cover href={(t.href ?? kpiHref(t.icon))!} label={t.label} /> : null}
          <span className="ic"><Icon name={t.icon} /></span>
          <div><div className="l">{t.label}</div><div className="v">{t.value}</div><div className={`s ${t.tone ?? ""}`}>{t.sub}</div></div>
        </div>
      ))}
    </>
  );
}

function avgSub(h: Health) {
  const w = h.sleepWeek.filter((d) => d.hours > 0);
  if (w.length < 2) return "Last night";
  return `${(w.reduce((a, d) => a + d.hours, 0) / w.length).toFixed(1)} hr avg this week`;
}
// Plain arithmetic toward your own goal and date, not advice: lb to go ÷ weeks left.
function pace(h: Health | undefined, today: string) {
  if (!h?.weight || h.goalLb === null || h.goalLb === undefined) return null;
  const toGo = h.weight.lb - h.goalLb;
  const last = new Date(`${h.weight.date.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(config.goalDate)) return { toGo, weeks: 0, perWeek: null, by: "", last };
  const weeks = (Date.parse(`${config.goalDate}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / (7 * 864e5);
  const by = new Date(`${config.goalDate}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return { toGo, weeks, perWeek: weeks > 0 ? toGo / weeks : null, by, last };
}
function paceSub(h: Health | undefined, today: string) {
  const p = pace(h, today);
  if (!p) return undefined;
  if (p.toGo <= 0) return "At your goal";
  return p.perWeek !== null ? `${p.perWeek.toFixed(1)} lb/wk · by ${p.by}` : undefined;
}
function deltaSub(h?: Health) {
  if (!h?.weight || h.weight.previousLb === undefined) return h?.weight ? `${h.weight.lb.toFixed(1)} lb now` : "";
  const d = h.weight.lb - h.weight.previousLb;
  return `${d > 0 ? "+" : d < 0 ? "−" : ""}${Math.abs(d).toFixed(1)} lb vs last time`;
}
function deltaTone(h?: Health): "up" | "down" | undefined {
  if (!h?.weight || h.weight.previousLb === undefined || h.goalLb === null) return undefined;
  const closer = Math.abs(h.weight.lb - h.goalLb) < Math.abs(h.weight.previousLb - h.goalLb);
  return closer ? "up" : "down";
}

function Agenda({ events, today }: { events: CalEvent[]; today: string }) {
  if (!events.length) return <Empty what="A clear week" how="Nothing on your calendar for the next 7 days." />;
  const shownEvents = events.slice(0, 4); // four fit the card; the Calendar app has the rest
  const days = [...new Set(shownEvents.map((e) => e.day))];
  return (
    <ul className="agenda">
      {days.map((day) => (
        <li key={day} style={{ display: "contents" }}>
          <div className="d">{day === today ? "TODAY" : day === addDays(today, 1) ? "TOMORROW" : fmtDay(day, { weekday: "long", month: "short", day: "numeric" }).toUpperCase()}</div>
          {shownEvents.filter((e) => e.day === day).map((e, i) => (
            <div key={i} className={`e${e.tag ? ` ${e.tag}` : ""}`}><time>{e.allDay ? "All day" : e.start}</time><span>{e.title}</span>{e.tag === "extra" ? <em>{config.extraCalendarLabel}</em> : null}</div>
          ))}
        </li>
      ))}
    </ul>
  );
}

function HealthCard({ h, today }: { h: Health; today: string }) {
  const mins = h.workoutsToday.reduce((a, w) => a + w.minutes, 0);
  const p = pace(h, today);
  const sleepAvg = h.sleepWeek.filter((d) => d.hours > 0);
  return (
    <div className="hhub">
      <div className="hweight">
        {p ? (
          <>
            <div className="big">{p.toGo <= 0 ? "At goal" : <>{p.toGo.toFixed(1)}<small> lb to go</small></>}</div>
            {p.toGo > 0 && p.perWeek !== null ? <div className="need"><b>{p.perWeek.toFixed(1)} lb/week</b> to reach it by {p.by}</div> : null}
            <div className="meta">Goal {h.goalLb} lb · last weigh-in {p.last}</div>
          </>
        ) : (
          <div className="meta">Weight shows after your next weigh-in syncs</div>
        )}
        {h.weightTrend.length > 1 ? <Spark points={h.weightTrend.map((d) => d.lb)} goal={h.goalLb} height={46} /> : null}
        {h.sleep || mins ? (
          <div className="hstats">
            {h.sleep ? <span>Sleep <b>{h.sleep.hours.toFixed(1)} hr</b>{sleepAvg.length > 1 ? ` · avg ${(sleepAvg.reduce((a, d) => a + d.hours, 0) / sleepAvg.length).toFixed(1)}` : ""}</span> : null}
            {mins ? <span>Moved <b>{mins} min</b></span> : null}
          </div>
        ) : null}
      </div>
      <ul className="hlist">
        <li className="hgo"><a href="/import"><b>Import Health history</b><span>›</span></a></li>
        <li className="hgo"><a href="/history"><b>Workout history</b><span>›</span></a></li>
        <li className="hgo"><a href="/workout"><b>This week's plan</b><span>›</span></a></li>
      </ul>
    </div>
  );
}

function Week({ w }: { w: Weather }) {
  const hair = hairCall(w);
  const lo = Math.min(...w.days.map((d) => d.low)), hi = Math.max(...w.days.map((d) => d.high));
  const px = (t: number) => ((t - lo) / (hi - lo || 1)) * 46;
  return (
    <div className="wk">
      <div className="hair">
        <div className="k">HAIR TODAY · DEW POINT {r(w.now.dewPoint)}°</div>
        <div className="t">{hair.headline}</div>
        <div className="x">{hair.detail}</div>
      </div>
      <div className="days">
        {w.days.map((d, i) => (
          <div key={d.date} className={`day${i === 0 ? " today" : ""}`}>
            <span>{i === 0 ? "Today" : wd(d.date)}</span>
            <span style={{ color: "var(--accent-deep)" }}><WeatherIcon kind={describe(d.code).kind} size={20} /></span>
            <b>{r(d.high)}°</b>
            <span className="rng" style={{ height: `${12 + px(d.high) - px(d.low)}px`, marginBottom: `${px(d.low)}px` }} />
            <span>{r(d.low)}°</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Workout({ today, health }: { today: string; health: Result<Health> }) {
  const s = sessionFor(today);
  const done = health.ok ? health.data.workoutsToday : [];
  const mins = done.reduce((a, w) => a + w.minutes, 0);
  const last = !done.length && health.ok ? health.data.workoutsRecent[0] : undefined;
  return (
    <>
      <header>
        <h2><span className="ic"><Icon name="heart" size={18} /></span>Workout</h2>
        {done.length ? <span className="pill">{mins} min logged</span> : <small>{fmtDay(today, { weekday: "long" })}</small>}
      </header>
      <div className="wo">
        <div className="wo-t">{s.title}</div>
        {s.run ? <div className="wo-run"><b>{s.run.miles}</b><span>{s.run.kind}</span></div> : null}
        {s.note ? <div className="wo-n">{s.note}</div> : null}
        {last ? <div className="wo-last">Last logged: {workoutLabel(last.name)} · {fmtDay(last.day, { weekday: "short" })} · {last.minutes} min</div> : null}
        {s.lifts?.length ? (
          <>
            {s.optional ? <div className="wo-n">Optional full-body lift:</div> : s.cardio && !s.run ? <div className="wo-n">Plus {s.cardio.toLowerCase()}</div> : null}
            <ul className="wo-l">
              {s.lifts.slice(0, last ? 4 : 5).map((l) => <li key={l.name}><span>{l.name}</span><b>{l.sets}</b></li>)}
            </ul>
            {s.lifts.length > (last ? 4 : 5) ? <div className="wo-more">+{s.lifts.length - (last ? 4 : 5)} more · tap for the full plan</div> : null}
          </>
        ) : null}
      </div>
    </>
  );
}


// Whole-card tap target. Buttons and links inside a card sit above it.
function Cover({ href, label }: { href: string; label: string }) {
  const external = /^https?:/.test(href);
  return <a className="cover" href={href} aria-label={label} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} />;
}

function forecastUrl(p: Place) {
  return `https://forecast.weather.gov/MapClick.php?lat=${p.lat}&lon=${p.lon}`;
}

function kpiHref(icon: string) {
  if (icon === "moon" || icon === "scale" || icon === "heart") return "x-apple-health://";
  if (icon === "calendar") return "calshow://";
  if (icon === "drop") return null;
  return null;
}
