# Home dashboard

A glass-style wall dashboard for the Echo Show 15, iPad, phone or computer: clock and greeting,
weather with an hourly chart, sunrise and sunset, key numbers, calendar, bills and budget, reading list, health
trends, workout of the day, photo of the day, quote of the day, plus a Home page with Blink
cameras and an optional morning digest. Seven color themes and a little sparkle.

**New here? Follow [SETUP.md](SETUP.md).** It's written for non-developers.

## One-click deploy

**Own copy with a private database** (needed for Apple Health and Blink): this asks for a dashboard
password (`DASH_ACCESS_KEY`) and creates a free Supabase database through Vercel; the build creates
the tables (`scripts/setup-db.mjs`, using `POSTGRES_URL_NON_POOLING`).

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fheadhuncho1234%2Fhome-dashboard-template&project-name=my-dashboard&repository-name=my-dashboard&env=DASH_ACCESS_KEY&envDescription=Make%20up%20a%20password%20for%20your%20dashboard.%20You%27ll%20type%20it%20once%20on%20each%20screen.&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22supabase%22%2C%22productSlug%22%3A%22supabase%22%2C%22protocol%22%3A%22storage%22%7D%5D)

**Basics only** (no database, no settings):

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fheadhuncho1234%2Fhome-dashboard-template&project-name=my-dashboard&repository-name=my-dashboard)

The button copies this repository into your own GitHub and deploys it. No settings are needed:
the first visit on each screen opens a short **Make it yours** screen (name, city, colors).

Simplest for a friend who isn't techie: deploy it once yourself and send them the address. Each
screen keeps its own name, city, colors and bills (cookies and browser storage), so their data
stays on their device and yours on yours.

## For whoever set this up

Nothing is required. Name, city, colors, a calendar link and a photo album link are set per screen on
`/setup` (cookies). Bills and budget save in the browser unless Supabase is set up.
Environment variables (see `.env.example`) are optional defaults and unlock the extras below.

| Card | Needs |
| --- | --- |
| Clock, greeting, weather, sunrise/sunset, 7 days, hair call, reading, quote | Nothing (Open-Meteo, public RSS) |
| Theme | Colors button in the dock, or `DASH_THEME` (blush, sage, ocean, lavender, peach, red, blue); `?theme=<name>` previews per screen (cookie) |
| Calendar, Events today, Next up | Link in `/setup`, or `CALENDAR_ICS_URL` (+ optional `EXTRA_ICS_URL`, `EXTRA_ICS_LABEL`) |
| Photo of the day | Link in `/setup`, or `ICLOUD_ALBUM_URL` (+ `DASH_PHOTO_TITLE`, `DASH_PHOTO_CAPTION`, `DASH_COUNT_SINCE`, `DASH_COUNT_LABEL`) |
| Second clock | `DASH_SECOND_TZ`, `DASH_SECOND_CITY`, `DASH_SECOND_LABEL` |
| Health, sleep, workouts, weight goal | Supabase + Health Auto Export (SETUP.md), `DASH_GOAL_WEIGHT_LB`, `DASH_GOAL_DATE` |
| Bills & budget | Typed in on the card, saved in the browser; with Supabase + `DASH_ACCESS_KEY` saved there and shared by every screen (adds the Next bill tile) |
| Blink cameras | Supabase + sign-in at `/blink` |
| Morning digest | Supabase; a scheduled job writes a row to `dashboard_digest` (below) |
| Training plan | Edit `lib/workouts.ts` |
| Reading and Top tea feeds | Edit `lib/config.ts` |
| Verse of the day | `DASH_SHOW_VERSE=on` (otherwise a quote of the day) |

Vercel-level personal data (calendar, album, health, cameras set in env vars) only shows once
`DASH_ACCESS_KEY` is set; every page then needs the key (`/?key=...` once per screen; a cookie keeps
it for a year). Per-screen Setup links don't need it: only that screen sends them. `/demo` shows sample
data. Setting `DASH_NAME` skips the first-run Setup redirect.

## Database

`supabase/setup.sql` runs automatically on each build when Vercel's Supabase integration is connected,
and from the "Set up now" button on `/connect/health`. To run it by hand, paste it into the Supabase SQL Editor.
The Health Auto Export header value is made from `DASH_ACCESS_KEY` and shown on `/connect/health`
(set `HEALTH_WEBHOOK_SECRET` to override). `SUPABASE_SECRET_KEY` works in place of `SUPABASE_SERVICE_ROLE_KEY`.


`supabase/setup.sql` creates every table in a fresh Supabase project. RLS is on with no policies,
so only the server's service-role key can read or write.

## Morning digest (optional)

Insert one row a day into `dashboard_digest`, or POST the JSON to `/api/digest` with
`Authorization: Bearer <DIGEST_WEBHOOK_SECRET>`:

```json
{
  "date": "2027-01-04",
  "summary": "One line on the day.",
  "email":  [{ "from": "Sender", "subject": "Subject", "why": "Why it matters", "needs_reply": true }],
  "todos":  [{ "title": "To-do", "due": "Today", "done": false }],
  "claude": [{ "title": "Task", "state": "Needs you", "note": "What it waits on" }]
}
```

## Blink

Blink has no public API. This uses the same sign-in as the open-source blinkpy library, so Blink
can break it without notice. Tokens are stored encrypted in `dashboard_secrets`, keyed off
`DASH_ACCESS_KEY` (changing the key means signing in to Blink again). No live view in a browser.

## Development

```
npm install
npm run dev
```

## Credits

Sun photos (public/sun) are free under the Unsplash License: sunrise by ft shafi (@ftshafi),
sunset by Hannah Reding (@hannahrdg). Verse of the day: World English Bible (public domain), via bible-api.com.
