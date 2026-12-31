import WorkoutView from "@/components/WorkoutView";
import { getHealth } from "@/lib/health";

export const dynamic = "force-dynamic";
export const metadata = { title: "Training plan" };

export default async function WorkoutPage() {
  const health = await getHealth();
  return <WorkoutView log={health.ok ? health.data.workoutsRecent : []} />;
}
