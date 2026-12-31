import ImportHealth from "@/components/ImportHealth";
import Sheet from "@/components/Sheet";

export const dynamic = "force-dynamic";
export const metadata = { title: "Import health history" };

export default function ImportPage() {
  return (
    <Sheet active="/workout" title="Health history" icon="heart" sub="Load everything from your Apple Health export">
      <section className="sheetgrid one">
        <ImportHealth />
      </section>
    </Sheet>
  );
}
