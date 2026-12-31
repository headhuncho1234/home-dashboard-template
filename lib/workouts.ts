// Your training plan. Edit it below. The card shows today's session and rotates
// the "or" and "some kind of" picks by date, so the same day doesn't repeat every week.

export type Lift = { sets: string; name: string | string[] };

export const legDay: Lift[] = [
  { sets: "3 × 8–12", name: ["Goblet squat", "Back squat"] },
  { sets: "3 × 8–10", name: "Romanian deadlift" },
  { sets: "3 × 10 each", name: ["Reverse lunge", "Step-up"] },
  { sets: "3 × 12", name: "Hip thrust" },
  { sets: "3 × 12", name: "Leg curl" },
  { sets: "3 × 15", name: "Calf raise" },
  { sets: "3 × 10 each", name: "Single-leg RDL" },
  { sets: "3 × 30 s", name: "Plank" },
];

export const upperDay: Lift[] = [
  { sets: "3 × 8–12", name: ["Dumbbell shoulder press", "Seated machine press"] },
  { sets: "3 × 8–12", name: ["Push-up", "Dumbbell bench press"] },
  { sets: "3 × 12", name: "Lateral raise" },
  { sets: "3 × 10", name: ["Dumbbell curl", "Hammer curl", "Cable curl"] },
  { sets: "3 × 8–10", name: ["Lat pulldown", "Assisted pull-up"] },
  { sets: "3 × 12", name: ["Triceps rope extension", "Overhead dumbbell extension"] },
  { sets: "3 × 10", name: ["Seated cable row", "Single-arm dumbbell row"] },
  { sets: "3 × 15", name: ["Face pull", "Reverse fly"] },
];

export type Run = { miles: string; kind: string };
export type Session = { title: string; cardio?: string; run?: Run; lifts?: Lift[]; optional?: boolean; note?: string };

// A sample week to start from. Change the days, distances and lifts to your own plan.
export const LONG_RUN = "3 mi";

// 0 = Sunday
export const week: Record<number, Session> = {
  0: { title: "Long walk or run", cardio: "Long run", run: { miles: LONG_RUN, kind: "easy pace" } },
  1: { title: "Upper body", cardio: "Cardio", lifts: upperDay },
  2: { title: "Short run", cardio: "Short run", run: { miles: "2 mi", kind: "short run" }, optional: true },
  3: { title: "Lower body", cardio: "Cardio", lifts: legDay },
  4: { title: "Rest or stretch", note: "Take a walk, stretch, or rest." },
  5: { title: "Upper body & cardio", cardio: "Cardio", lifts: upperDay },
  6: { title: "Lower body & a short run", cardio: "Short run", run: { miles: "1.5 mi", kind: "short run" }, lifts: legDay },
};

const pick = (options: string | string[], seed: number) =>
  Array.isArray(options) ? options[seed % options.length] : options;

/** Today's session with the rotating picks resolved. dayKey is YYYY-MM-DD in the dashboard's time zone. */
export function sessionFor(dayKey: string) {
  const d = new Date(`${dayKey}T12:00:00Z`);
  const weekday = d.getUTCDay();
  const weekNo = Math.floor(d.getTime() / (7 * 864e5));
  const s = week[weekday];
  let lifts = s.lifts?.map((l, i) => ({ sets: l.sets, name: pick(l.name, weekNo + i) }));
  // Optional full-body lift on run days: two balanced picks from the plan, alternating by week.
  if (s.optional) {
    const plans = [
      { legs: [0, 3, 4], upper: [0, 6, 4] }, // squat, RDL, hip thrust · press, row, pull-up
      { legs: [1, 2, 7], upper: [2, 3, 5] }, // deadlift, hack/pendulum, lunge · laterals, curl, triceps
    ];
    const p = plans[weekNo % 2];
    lifts = [...p.legs.map((i) => legDay[i]), ...p.upper.map((i) => upperDay[i])].map((l, i) => ({
      sets: l.sets,
      name: pick(l.name, weekNo + i),
    }));
  }
  return { ...s, lifts };
}
