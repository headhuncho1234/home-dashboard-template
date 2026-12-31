import { XMLParser } from "fast-xml-parser";
import { config, type Feed } from "./config";
import { fetchWithTimeout, type Result } from "./result";

export type Article = { title: string; link: string; source?: string; published?: string };
export type FeedResult = { feed: Feed; result: Result<Article[]> };

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "" });
const asArray = <T,>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "\u2019", lsquo: "\u2018", rdquo: "\u201d", ldquo: "\u201c", ndash: "\u2013", mdash: "\u2014", hellip: "\u2026" };
// Feeds often double-encode entities inside CDATA (TechCrunch: "AI&#8217;s").
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return named[e.toLowerCase()] ?? m;
  });
const text = (v: unknown): string =>
  decode(typeof v === "string" ? v : v && typeof v === "object" && "#text" in v ? String((v as any)["#text"]) : "");

async function readFeed(feed: Feed, revalidate = 43200): Promise<Result<Article[]>> {
  try {
    const res = await fetchWithTimeout(feed.url, {
      next: { revalidate }, // reading list: every 12 hours
      headers: { "user-agent": "home-dashboard/0.1 (personal dashboard)" },
    });
    if (!res.ok) return { ok: false, reason: `Feed answered ${res.status}` };
    const xml = parser.parse(await res.text());
    const rssItems = asArray(xml?.rss?.channel?.item);
    const atomItems = asArray(xml?.feed?.entry);
    const items: Article[] = rssItems.length
      ? rssItems.map((i: any) => {
          // Google News titles end in " - Source"; split it so the card can show the source quietly.
          const raw = text(i.title).trim();
          const src = text(i.source).trim();
          const title = src && raw.endsWith(` - ${src}`) ? raw.slice(0, -(src.length + 3)) : raw;
          return { title, link: text(i.link).trim(), source: src || undefined, published: text(i.pubDate) || undefined };
        })
      : atomItems.map((e: any) => ({
          title: text(e.title).trim(),
          link: asArray(e.link)[0]?.href ?? "",
          published: text(e.updated) || undefined,
        }));
    const clean = items.filter((a) => a.title && a.link).slice(0, 6);
    return clean.length ? { ok: true, data: clean } : { ok: false, reason: "Feed had no stories" };
  } catch {
    return { ok: false, reason: "Couldn't reach the feed" };
  }
}

export async function getReading(): Promise<FeedResult[]> {
  return Promise.all(config.feeds.map(async (feed) => ({ feed, result: await readFeed(feed) })));
}

// "Top stories" pop-out in the dock, refreshed every 30 minutes. Feeds live in config.topFeeds.
const TEA: { feed: Feed; take: number; kind: "breaking" | "tea" }[] = config.topFeeds.map((feed) => ({ feed, take: 3, kind: "tea" as const }));
// Leaves out anything with a word from DASH_HIDE_WORDS, for feeds and the digest alike.
const BLOCKED = config.hideWords.length ? new RegExp(config.hideWords.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "i") : null;
export const teaAllowed = (...parts: (string | undefined)[]) => !BLOCKED || !parts.some((p) => p && BLOCKED.test(p));
export type TeaItem = Article & { kind: "breaking" | "tea" | "trend"; outlet: string; blurb?: string };
export async function getTea(): Promise<TeaItem[]> {
  const parts = await Promise.all(
    TEA.map(async (t) => {
      const r = await readFeed(t.feed, 1800);
      return r.ok ? r.data.filter((a) => teaAllowed(a.title, a.link)).slice(0, t.take).map((a) => ({ ...a, kind: t.kind, outlet: t.feed.label })) : [];
    }),
  );
  return parts.flat();
}
