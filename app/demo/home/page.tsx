import HomeView from "@/components/HomeView";

// Made-up camera data, for checking the Home & inbox layout without the access key.
export const dynamic = "force-dynamic";
export const metadata = { title: "Home and inbox (sample)", robots: { index: false } };
export default function DemoHome() {
  return <HomeView demo />;
}
