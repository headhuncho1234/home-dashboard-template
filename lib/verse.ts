import { fetchWithTimeout } from "./result";

// One well-known verse a day, in the World English Bible (public domain). The text comes
// from bible-api.com (WEB is its default) and is cached for a day; if it can't be reached,
// the card shows the reference and opens the passage on Bible Gateway.
const refs = [
  "Jeremiah 29:11", "Philippians 4:13", "Proverbs 3:5-6", "Isaiah 40:31", "Romans 8:28",
  "Psalm 23:1-3", "Joshua 1:9", "Matthew 6:33", "John 3:16", "Psalm 46:1",
  "Isaiah 41:10", "2 Timothy 1:7", "Philippians 4:6-7", "Psalm 37:4", "Romans 12:2",
  "Galatians 6:9", "Lamentations 3:22-23", "Psalm 118:24", "Matthew 11:28", "1 Peter 5:7",
  "Proverbs 16:3", "Colossians 3:23", "Psalm 121:1-2", "Romans 15:13", "Hebrews 11:1",
  "James 1:5", "Psalm 139:14", "Zephaniah 3:17", "Isaiah 43:2", "Ephesians 2:10",
  "Psalm 27:1", "2 Corinthians 5:7", "Micah 6:8", "Psalm 91:1-2", "John 14:27",
  "Romans 5:3-4", "Proverbs 31:25", "Deuteronomy 31:6", "Psalm 19:14", "1 Corinthians 16:14",
];

export type DailyVerse = { reference: string; text?: string; link: string };

export async function getVerse(dayKey: string): Promise<DailyVerse> {
  const day = Math.floor(Date.parse(`${dayKey}T12:00:00Z`) / 864e5);
  const reference = refs[((day % refs.length) + refs.length) % refs.length];
  const link = `https://www.biblegateway.com/passage/?search=${encodeURIComponent(reference)}&version=WEB`;
  try {
    const res = await fetchWithTimeout(`https://bible-api.com/${encodeURIComponent(reference)}?translation=web`, { next: { revalidate: 86400 }, timeoutMs: 5000 });
    if (!res.ok) return { reference, link };
    const j = await res.json();
    const text = String(j?.text ?? "").replace(/\s+/g, " ").trim();
    return text ? { reference, text, link } : { reference, link };
  } catch {
    return { reference, link };
  }
}

// Quote of the day, shown instead of the verse unless DASH_SHOW_VERSE is on.
// Short public-domain lines, so nothing needs a network call.
const quotes: { text: string; by: string }[] = [
  { text: "Well done is better than well said.", by: "Benjamin Franklin" },
  { text: "It always seems impossible until it's done.", by: "Nelson Mandela" },
  { text: "What we think, we become.", by: "Buddha" },
  { text: "The secret of getting ahead is getting started.", by: "Mark Twain" },
  { text: "Act as if what you do makes a difference. It does.", by: "William James" },
  { text: "Nothing will work unless you do.", by: "Maya Angelou" },
  { text: "Simplicity is the ultimate sophistication.", by: "Leonardo da Vinci" },
  { text: "Do what you can, with what you have, where you are.", by: "Theodore Roosevelt" },
  { text: "Little by little, one travels far.", by: "J. R. R. Tolkien" },
  { text: "Whatever you are, be a good one.", by: "Abraham Lincoln" },
  { text: "Happiness depends upon ourselves.", by: "Aristotle" },
  { text: "Turn your wounds into wisdom.", by: "Oprah Winfrey" },
  { text: "If you're going through hell, keep going.", by: "Winston Churchill" },
  { text: "Be yourself; everyone else is already taken.", by: "Oscar Wilde" },
  { text: "The best way out is always through.", by: "Robert Frost" },
  { text: "Energy and persistence conquer all things.", by: "Benjamin Franklin" },
  { text: "Dwell on the beauty of life.", by: "Marcus Aurelius" },
  { text: "Quality is not an act, it is a habit.", by: "Aristotle" },
  { text: "Start where you are. Use what you have. Do what you can.", by: "Arthur Ashe" },
  { text: "The journey of a thousand miles begins with one step.", by: "Lao Tzu" },
];

export function getQuote(dayKey: string): DailyVerse {
  const day = Math.floor(Date.parse(`${dayKey}T12:00:00Z`) / 864e5);
  const q = quotes[((day % quotes.length) + quotes.length) % quotes.length];
  return { reference: q.by, text: q.text, link: `https://www.google.com/search?q=${encodeURIComponent(`"${q.text}" ${q.by}`)}` };
}
