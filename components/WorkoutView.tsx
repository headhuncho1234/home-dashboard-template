import Sheet from "@/components/Sheet";
import { addDays, fmtDay, todayKey } from "@/lib/dates";
import { sessionFor } from "@/lib/workouts";
import { workoutLabel, type WorkoutLog } from "@/lib/health";


export default function WorkoutView({ log, demo }: { log: WorkoutLog[]; demo?: boolean }) {
  const today = todayKey();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  return (
    <Sheet active="/workout" title="This week's training" icon="heart" sub="Today first. Picks rotate each week.">
      <section className="sheetgrid">
        <div className="card wlog">
          <header><h2>Logged</h2><small>Apple Health · last 14 days</small></header>
          {log.length ? (
            <ul className="wo-l">
              {log.map((w) => (
                <li key={w.start + w.name}>
                  <span>{fmtDay(w.day, { weekday: "short", month: "short", day: "numeric" })} · {workoutLabel(w.name)}</span>
                  <b>{w.minutes} min{w.kcal ? ` · ${w.kcal} kcal` : ""}</b>
                </li>
              ))}
            </ul>
          ) : (
            <div className="wo-n">Workouts show up here after your next Health Auto Export run.</div>
          )}
          <a className="imp-link" href={demo ? "/demo/history" : "/history"}>Full history &amp; stats ›</a>
        </div>
        {days.map((day, i) => {
          const s = sessionFor(day);
          return (
            <div key={day} className={`card${i === 0 ? " now" : ""}`}>
              <header><h2>{i === 0 ? "Today" : fmtDay(day, { weekday: "long" })}</h2><small>{fmtDay(day, { month: "short", day: "numeric" })}</small></header>
              <div className="wo">
                <div className="wo-t">{s.title}</div>
                {s.run ? <div className="wo-run"><b>{s.run.miles}</b><span>{s.run.kind}</span></div> : null}
                {s.note ? <div className="wo-n">{s.note}</div> : null}
                {s.lifts?.length ? (
                  <>
                    {s.optional ? <div className="wo-n">Optional full-body lift:</div> : s.cardio && !s.run ? <div className="wo-n">Plus {s.cardio.toLowerCase()}</div> : null}
                    <ul className="wo-l">{s.lifts.map((l) => <li key={l.name}><span>{l.name}</span><b>{l.sets}</b></li>)}</ul>
                  </>
                ) : null}
              </div>
            </div>
          );
        })}
      </section>
    </Sheet>
  );
}
