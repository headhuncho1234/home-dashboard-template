export type Feed = { id: string; label: string; url: string };

// Everything personal comes from environment variables (set them in Vercel), so the code
// holds no one's details. Leave a variable empty and its card stays off or shows a neutral default.
const num = (v: string | undefined, fallback: number | null) => {
  if (v === undefined || v.trim() === "") return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};
const txt = (v: string | undefined) => v?.trim() || "";
const on = (v: string | undefined) => /^(1|on|yes|true)$/i.test(v?.trim() ?? "");

export const themes = ["blush", "sage", "ocean", "lavender", "peach", "red", "blue"] as const;
export type Theme = (typeof themes)[number];
export const pickTheme = (v?: string): Theme => (themes as readonly string[]).includes(v?.trim().toLowerCase() ?? "") ? (v!.trim().toLowerCase() as Theme) : "ocean";

export const config = {
  name: txt(process.env.DASH_NAME), // greeting: "Good morning, <name>"
  timezone: process.env.DASH_TZ || "America/New_York",
  location: {
    label: process.env.DASH_LOCATION_LABEL || "New York",
    lat: num(process.env.DASH_LAT, 40.7128) as number,
    lon: num(process.env.DASH_LON, -74.006) as number,
  },
  // Color theme: blush, sage, ocean, lavender, peach, red or blue. ?theme=sage previews one on a screen.
  theme: pickTheme(process.env.DASH_THEME),
  // Optional second clock in the greeting card, e.g. a city where family lives.
  secondClock: process.env.DASH_SECOND_TZ
    ? { tz: process.env.DASH_SECOND_TZ.trim(), city: txt(process.env.DASH_SECOND_CITY) || "Other city", who: txt(process.env.DASH_SECOND_LABEL) || undefined }
    : undefined,
  // Photo tile: caption under the photo of the day (iCloud album, ICLOUD_ALBUM_URL).
  photoTitle: txt(process.env.DASH_PHOTO_TITLE) || "Photo of the day",
  photoCaption: txt(process.env.DASH_PHOTO_CAPTION),
  // Optional "days since" counter on the photo tile (YYYY-MM-DD), e.g. an anniversary.
  countSince: txt(process.env.DASH_COUNT_SINCE),
  countLabel: txt(process.env.DASH_COUNT_LABEL) || "days",
  // Second calendar (EXTRA_ICS_URL), tagged in the list with this label, e.g. "School".
  extraCalendarLabel: txt(process.env.EXTRA_ICS_LABEL) || "Family",
  // Weight goal (pounds) and date to reach it (YYYY-MM-DD). Leave empty to hide the goal.
  goalWeightLb: num(process.env.DASH_GOAL_WEIGHT_LB, null),
  goalDate: txt(process.env.DASH_GOAL_DATE),
  // Verse of the day card. Off by default; a quote of the day shows instead.
  showVerse: on(process.env.DASH_SHOW_VERSE),
  // Reading list. Edit freely: any RSS or Atom feed works.
  feeds: [
    { id: "news", label: "NPR News", url: "https://feeds.npr.org/1001/rss.xml" },
    { id: "health", label: "Health", url: "https://feeds.npr.org/1128/rss.xml" },
    { id: "tech", label: "Tech", url: "https://techcrunch.com/feed/" },
    { id: "science", label: "Science", url: "https://feeds.npr.org/1007/rss.xml" },
  ] satisfies Feed[],
  // "Top stories" pop-out in the bottom dock. Swap in any feeds you like.
  topFeeds: [
    { id: "culture", label: "NPR Culture", url: "https://feeds.npr.org/1008/rss.xml" },
    { id: "music", label: "NPR Music", url: "https://feeds.npr.org/1039/rss.xml" },
  ] satisfies Feed[],
  // Words that should never show in the pop-out (comma separated in DASH_HIDE_WORDS).
  hideWords: txt(process.env.DASH_HIDE_WORDS).split(",").map((w) => w.trim()).filter(Boolean),
};

// Browser bar and home-screen colors for each theme.
export const themeColor: Record<Theme, string> = {blush: "#f7dbe3",  sage: "#dfece2",  ocean: "#dbe8f3",  lavender: "#e9e1f4",  peach: "#f8e2d4", red: "#f9dfe0", blue: "#dbe4f8"};

// One-click "own copy": Vercel copies this repo, asks for a dashboard password and makes a free
// Supabase database for it. The build then creates the tables (scripts/setup-db.mjs).
export const OWN_COPY_URL = "https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fheadhuncho1234%2Fhome-dashboard-template&project-name=my-dashboard&repository-name=my-dashboard&env=DASH_ACCESS_KEY&envDescription=Make%20up%20a%20password%20for%20your%20dashboard.%20You%27ll%20type%20it%20once%20on%20each%20screen.&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22supabase%22%2C%22productSlug%22%3A%22supabase%22%2C%22protocol%22%3A%22storage%22%7D%5D";
