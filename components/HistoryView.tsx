import Sheet from "@/components/Sheet";
import { Spark } from "@/components/charts";
import { config } from "@/lib/config";
import { daysBetween, fmtDay, todayKey } from "@/lib/dates";
import type { Avg, History, Week } from "@/lib/history";
import { workoutLabel } from "@/lib/health";
import Vo2Card from "@/components/Vo2Card";


const n0 = (v: number) => Math.round(v).toLocaleString("en-US");
const mi = (v: number) => (v ? `${v.toFixed(1)} mi` : "–");

function Row({ label, w, hi }: { label: string; w: Avg | Week; hi?: boolean }) {
  return (
    <tr className={hi ? "hi" : ""}>
      <th>{label}</th>
      <td>{"sessions" in w ? (Number.isInteger(w.sessions) ? w.sessions : w.sessions.toFixed(1)) : ""}</td>
      <td>{n0(w.minutes)}</td>
      <td>{n0(w.kcal)}</td>
      <td>{mi(w.runMi)}</td>
      <td>{mi(w.walkMi)}</td>
      <td>{Number.isInteger(w.strength) ? w.strength : w.strength.toFixed(1)}</td>
    </tr>
  );
}


// Phone: the comparison table becomes one compact row per line.
function MRow({ label, w, hi }: { label: string; w: Avg | Week; hi?: boolean }) {
  const st = Number.isInteger(w.strength) ? w.strength : w.strength.toFixed(1);
  const se = Number.isInteger(w.sessions) ? w.sessions : w.sessions.toFixed(1);
  return (
    <li className={hi ? "hi" : ""}>
      <b>{label}</b>
      <span>{se} sessions · {n0(w.minutes)} min · {n0(w.kcal)} kcal</span>
      <span>Run {mi(w.runMi)} · walk {mi(w.walkMi)} · {st} strength</span>
    </li>
  );
}

export default function HistoryView({ h }: { h: History; demo?: boolean }) {
  const today = todayKey();
  const twelve = h.averages[1];
  const plan = h.plan;
  const goal = config.goalWeightLb;
  const weeksLeft = /^\d{4}-\d{2}-\d{2}$/.test(config.goalDate) ? Math.max(daysBetween(today, config.goalDate) / 7, 0) : 0;
  const toGo = h.weight && goal ? Math.max(h.weight.lb - goal, 0) : null;
  const pace = toGo !== null && weeksLeft > 0 ? toGo / weeksLeft : null;
  const hrvDelta = h.hrv.recent && h.hrv.baseline ? Math.round(((h.hrv.recent - h.hrv.baseline) / h.hrv.baseline) * 100) : null;
  const runGap = plan.runMiLo - twelve.runMi;
  const liftGap = plan.strengthDays - twelve.strength;

  return (
    <Sheet active="/workout" title="Workout history" icon="heart" sub={`${h.total.toLocaleString("en-US")} workouts since ${h.first ? fmtDay(h.first, { month: "short", year: "numeric" }) : "the start"}`}>
      <section className="hist">
        <div className="card hcompare">
          <header><h2>This week vs your past</h2><small>Week of {fmtDay(h.thisWeek.monday)}</small></header>
          <table className="htable">
            <thead><tr><th></th><th>Sessions</th><th>Min</th><th>kcal</th><th>Run</th><th>Walk</th><th>Strength</th></tr></thead>
            <tbody>
              <Row label="This week" w={h.thisWeek} hi />
              {h.averages.map((a) => <Row key={a.label} label={`${a.label} (avg/wk)`} w={a} />)}
              <tr className="plan"><th>Your plan</th><td>7</td><td></td><td></td><td>{plan.runMiLo}–{plan.runMiHi} mi</td><td></td><td>{plan.strengthDays} (+{plan.optionalLifts} optional)</td></tr>
            </tbody>
          </table>
          <ul className="hrows">
            <MRow label="This week" w={h.thisWeek} hi />
            {h.averages.map((a) => <MRow key={a.label} label={`${a.label} avg / week`} w={a} />)}
            <li className="plan"><b>Your plan</b><span>Run {plan.runMiLo}–{plan.runMiHi} mi · {plan.strengthDays} strength (+{plan.optionalLifts} optional)</span></li>
          </ul>
        </div>

        <div className="card hgoals">
          <header><h2>Hitting your goals</h2><small>General guidance, not medical advice</small></header>
          <ul className="glist">
            {toGo !== null && pace !== null ? (
              <li><b>Weight:</b> {toGo.toFixed(1)} lb to {goal} lb by {fmtDay(config.goalDate)}, about {pace.toFixed(1)} lb a week. {pace > 2 ? "That's faster than the 1 to 2 lb a week usually called sustainable, so a later date may be kinder to your training." : "That's within the 1 to 2 lb a week usually called sustainable."}</li>
            ) : null}
            <li><b>Running:</b> your plan is {plan.runMiLo}–{plan.runMiHi} mi a week; your 12-week average is {twelve.runMi.toFixed(1)} mi. {runGap > 1 ? `Close the gap gradually: add about 10% a week rather than jumping straight to the plan.` : "You're running at or above the plan's level. Keep the long run capped where you set it."}</li>
            <li><b>Strength:</b> the plan has {plan.strengthDays} lifting days; you've averaged {twelve.strength.toFixed(1)} a week. {liftGap > 0.5 ? "Logging each lifting session keeps this count honest." : "You're on pace with the plan."}</li>
            <li><b>Burn:</b> workouts averaged {n0(twelve.kcal)} kcal a week over 12 weeks. Food does most of the work for weight; the training keeps the loss coming from fat, not muscle.</li>
            {hrvDelta !== null ? <li><b>Recovery:</b> HRV is {Math.abs(hrvDelta)}% {hrvDelta >= 0 ? "above" : "below"} your 2-month baseline. {hrvDelta <= -15 ? "That often means stress or poor sleep; an easy day may serve you better than a hard one." : "That's in your normal range."}</li> : null}
          </ul>
        </div>

        {h.vo2.latest && h.vo2.on && h.vo2.months.length >= 4 ? (
          <Vo2Card months={h.vo2.months} latest={h.vo2.latest} on={h.vo2.on} best={Math.max(...h.vo2.months.map((m) => m.v))} />
        ) : (
          <div className="card hmetric"><header><h2>VO2 max</h2></header><p className="sub">No VO2 max readings yet. Run the Health import once more to load them.</p></div>
        )}

        <div className="card hmetric">
          <header><h2>Stress (HRV)</h2><small>Apple Health has no stress score, so this uses heart rate variability. Higher is calmer.</small></header>
          {h.hrv.recent ? (
            <>
              <div className="big">{h.hrv.recent.toFixed(0)}<span>ms, 7-day avg</span></div>
              <div className="sub">{h.hrv.baseline ? `Your 2-month baseline is ${h.hrv.baseline.toFixed(0)} ms` : ""}</div>
              <Spark points={h.hrv.series} />
            </>
          ) : <p className="sub">No HRV readings yet. Run the Health import once more to load your history.</p>}
        </div>

        <div className="card hweeks">
          <header><h2>Every week</h2><small>Tap a week to see each workout</small></header>
          <div className="weeks scrolly" data-noswipe>
            {h.weeks.filter((w) => w.sessions).map((w) => (
              <details key={w.monday} open={w.monday === h.thisWeek.monday}>
                <summary>
                  <b>{fmtDay(w.monday, { month: "short", day: "numeric", year: "numeric" })}</b>
                  <span>{w.sessions} workouts · {n0(w.minutes)} min · {n0(w.kcal)} kcal{w.runMi ? ` · run ${w.runMi.toFixed(1)} mi` : ""}{w.walkMi ? ` · walk ${w.walkMi.toFixed(1)} mi` : ""}</span>
                </summary>
                <ul className="wo-l">
                  {w.items.map((x) => (
                    <li key={x.start}>
                      <span>{fmtDay(x.day, { weekday: "short", month: "short", day: "numeric" })} · {new Date(x.start).toLocaleTimeString("en-US", { timeZone: config.timezone, hour: "numeric", minute: "2-digit" })} · {workoutLabel(x.name)}</span>
                      <b>{x.minutes} min{x.kcal ? ` · ${x.kcal} kcal` : ""}{x.miles ? ` · ${x.miles.toFixed(2)} mi` : ""}</b>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </div>
      </section>
    </Sheet>
  );
}
