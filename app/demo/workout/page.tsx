import WorkoutView from "@/components/WorkoutView";
import { addDays, todayKey } from "@/lib/dates";

// Made-up workouts, for checking the Training layout without the access key.
export const dynamic = "force-dynamic";
export const metadata = { title: "Training plan (sample)", robots: { index: false } };

export default function DemoWorkout() {
  const t = todayKey();
  const names = ["Running", "Traditional Strength Training", "Walking", "Running", "Functional Strength Training", "Walking", "Running"];
  const log = names.map((name, i) => ({ name, day: addDays(t, -i - 1), start: `${addDays(t, -i - 1)}T12:00:00Z`, minutes: 30 + i * 4, kcal: 220 + i * 15 }));
  return <WorkoutView log={log} demo />;
}
