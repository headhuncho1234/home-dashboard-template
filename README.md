# Home dashboard

A glass-style wall dashboard for the Echo Show 15, iPad, phone or computer: clock and greeting,
weather with an hourly chart, sunrise and sunset, key numbers, calendar, bills and budget, reading list, health
trends, workout of the day, photo of the day, quote of the day, plus a Home page with Blink
cameras and an optional morning digest. Seven color themes and a little sparkle.

**New here? Follow [SETUP.md](SETUP.md).** It's written for non-developers.

## One-click deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fheadhuncho1234%2Fhome-dashboard-template&project-name=my-dashboard&repository-name=my-dashboard&env=DASH_ACCESS_KEY,DASH_NAME,DASH_THEME&envDescription=DASH_ACCESS_KEY%20is%20a%20password%20you%20make%20up.%20DASH_THEME%20is%20blush%2C%20sage%2C%20ocean%2C%20lavender%2C%20peach%2C%20red%20or%20blue.&envLink=https%3A%2F%2Fgithub.com%2Fheadhuncho1234%2Fhome-dashboard-template%2Fblob%2Fmain%2FSETUP.md)

The button copies this repository into your own GitHub and deploys it. It only works if you can
see this repository (it's public, or you were invited to it).

## Configuration

Everything personal is an environment variable; see `.env.example` for the full list with notes.
With nothing set, the dashboard shows weather for New York and "not connected" cards.

| Card | Needs |
| --- | --- |
| Clock, greeting, weather, sunrise/sunset, 7 days, hair call, reading, quote | Nothing (Open-Meteo, public RSS) |
| Theme | `DASH_THEME` (blush, sage, ocean, lavender, peach, red, blue); `?theme=<name>` previews per screen (cookie) |
| Calendar, Events today, Next up | `CALENDAR_ICS_URL` (+ optional `EXTRA_ICS_URL`, `EXTRA_ICS_LABEL`) |
| Photo of the day | `ICLOUD_ALBUM_URL` (+ `DASH_PHOTO_TITLE`, `DASH_PHOTO_CAPTION`, `DASH_COUNT_SINCE`, `DASH_COUNT_LABEL`) |
| Second clock | `DASH_SECOND_TZ`, `DASH_SECOND_CITY`, `DASH_SECOND_LABEL` |
| Health, sleep, workouts, weight goal | Supabase + Health Auto Export (SETUP.md), `DASH_GOAL_WEIGHT_LB`, `DASH_GOAL_DATE` |
| Bills & budget, Next bill | Supabase; typed in on the card (no bank connection) |
| Blink cameras | Supabase + sign-in at `/blink` |
| Morning digest | Supabase; a scheduled job writes a row to `dashboard_digest` (below) |
| Training plan | Edit `lib/workouts.ts` |
| Reading and Top tea feeds | Edit `lib/config.ts` |
| Verse of the day | `DASH_SHOW_VERSE=on` (otherwise a quote of the day) |

Personal cards only render once `DASH_ACCESS_KEY` is set, and every page then needs the key
(`/?key=...` once per screen; a cookie keeps it for a year). `/demo` shows sample data with no key.

## Database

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
