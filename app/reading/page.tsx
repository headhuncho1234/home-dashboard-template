import AutoRefresh from "@/components/AutoRefresh";
import Sheet from "@/components/Sheet";
import { getReading } from "@/lib/feeds";
import { config } from "@/lib/config";

export const metadata = { title: "Reading" };
export const revalidate = 3600;

const when = (s?: string) => {
  if (!s) return "";
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { timeZone: config.timezone, month: "short", day: "numeric" });
};

export default async function ReadingPage() {
  const feeds = await getReading();
  return (
    <Sheet active="/reading" title="Reading" icon="book" sub="Free to read, no paywalls. New stories every 12 hours.">
      <AutoRefresh minutes={60} />
      <section className="sheetgrid">
        {feeds.map(({ feed, result }) => (
          <div key={feed.id} className="card">
            <header><h2>{feed.label}</h2></header>
            {result.ok ? (
              <ul className="stories">
                {result.data.map((a) => (
                  <li key={a.link}>
                    <a href={a.link} target="_blank" rel="noopener noreferrer">
                      <span className="t">{a.title}</span>
                      <small>{[a.source, when(a.published)].filter(Boolean).join(" · ")}</small>
                    </a>
                  </li>
                ))}
              </ul>
            ) : <p className="muted">{result.reason}. Tries again shortly.</p>}
          </div>
        ))}
      </section>
    </Sheet>
  );
}
