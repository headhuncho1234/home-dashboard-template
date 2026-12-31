import Icon from "@/components/Icon";
import Dock from "@/components/Dock";

// A full-screen glass page that opens from a dashboard card. Scrolls, with a way back.
export default function Sheet({ title, icon, sub, active, children }: { title: string; icon: string; sub?: string; active?: string; children: React.ReactNode }) {
  return (
    <main className="sheet">
      <header className="card sheethead">
        <a className="back" href="/" aria-label="Back to today">‹ Today</a>
        <h1><span className="ic"><Icon name={icon} size={22} /></span>{title}</h1>
        {sub ? <small>{sub}</small> : null}
      </header>
      {children}
      {active ? <Dock active={active} /> : null}
    </main>
  );
}
