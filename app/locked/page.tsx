export const metadata = { title: "Locked" };

export default function Locked() {
  return (
    <main style={{ height: "100vh", display: "grid", placeItems: "center", fontFamily: "var(--sans)", color: "var(--ink-2)" }}>
      <p>This dashboard is private. Open it with your access link.</p>
    </main>
  );
}
