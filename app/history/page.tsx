import Sheet from "@/components/Sheet";
import HistoryView from "@/components/HistoryView";
import { getHistory } from "@/lib/history";

export const dynamic = "force-dynamic";
export const metadata = { title: "Workout history" };

export default async function HistoryPage() {
  const res = await getHistory();
  if (!res.ok) {
    return (
      <Sheet active="/workout" title="Workout history" icon="heart">
        <section className="sheetgrid one"><div className="card"><p>{res.reason}</p><a className="imp-link" href="/import">Import Health history ›</a></div></section>
      </Sheet>
    );
  }
  return <HistoryView h={res.data} />;
}
