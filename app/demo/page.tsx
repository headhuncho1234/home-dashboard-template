import Dashboard from "@/components/Dashboard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard sample", robots: { index: false, follow: false } };

// Made-up data only. Open to anyone, so the design can be shown without the access key.
export default function Demo() {
  return <Dashboard demo />;
}
