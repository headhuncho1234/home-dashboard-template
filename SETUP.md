# Set up your own home dashboard

About 20 minutes for the basics. You need a free GitHub account and a free Vercel account.
No coding. Everything personal is typed into Vercel, never into the code.

The dashboard works on an Echo Show 15, an iPad, a computer or a phone.

## 1. Get your own copy

**Easiest:** press the **Deploy** button in `README.md`. Vercel copies the dashboard into your
GitHub and puts it online in one go. Skip to step 3.

**Or by hand:**
1. On this repository's GitHub page, press **Use this template** > **Create a new repository**.
   Name it anything (for example `my-dashboard`) and choose **Private**.
2. Go to [vercel.com](https://vercel.com), sign in with GitHub, press **Add New** > **Project**,
   pick your new repository and press **Deploy**. Don't change any build settings.

## 2. Open it

Vercel shows your site's address, like `https://my-dashboard.vercel.app`. Open it. You'll see
the clock, the weather for New York and sample cards. That means it works.

## 3. Lock it and make it yours

In Vercel, open your project > **Settings** > **Environment Variables**. Add these one at a time
(Name on the left, Value on the right), then press **Save**.

| Name | What to put | Example |
| --- | --- | --- |
| `DASH_ACCESS_KEY` | A long password you make up. Required. | `sunflower-kettle-4821-river` |
| `DASH_NAME` | Your first name, for the greeting | `Jasmine` |
| `DASH_TZ` | Your time zone | `America/New_York` or `America/Chicago` |
| `DASH_LOCATION_LABEL` | Your city | `Atlanta` |
| `DASH_LAT` / `DASH_LON` | Your city's latitude and longitude (search "<city> latitude longitude") | `33.749` / `-84.388` |
| `DASH_THEME` | Colors: `blush`, `sage`, `ocean`, `lavender`, `peach`, `red` or `blue` | `sage` |

After saving, go to **Deployments**, press the **⋯** next to the newest one and choose
**Redeploy**. Every time you add or change a variable, redeploy once.

Then open your site with your key on the end, once on each screen:

```
https://my-dashboard.vercel.app/?key=sunflower-kettle-4821-river
```

Anyone without the key sees a locked page.

**Try the colors first:** add `&theme=sage` (or `blush`, `ocean`, `lavender`, `peach`, `red`, `blue`) to the
address to preview a theme on that screen. `&theme=default` goes back to `DASH_THEME`.

## 4. Put it on your screen

- **iPad or iPhone:** open the address with your key in Safari, tap **Share** > **Add to Home Screen**.
  It opens full screen like an app.
- **Echo Show 15:** open the Silk browser, go to the address with your key, and bookmark it.
  In the Echo's Settings > Display, turn off the screen timeout if you want it always on.
- **Computer:** just bookmark the address.

## 5. Optional add-ons

Add any of these whenever you like. Each card says "Not connected yet" until you do.

### Your calendar
- **iPhone (iCloud):** in the Calendar app, tap **Calendars**, tap ⓘ next to a calendar, turn on
  **Public Calendar**, and copy the link. Put it in `CALENDAR_ICS_URL`.
- **Google Calendar:** on a computer, Settings > your calendar > **Secret address in iCal format**.
  Copy it into `CALENDAR_ICS_URL`.
- A second calendar (school, family) goes in `EXTRA_ICS_URL`, with a tag in `EXTRA_ICS_LABEL`.

Treat these links like passwords: anyone with them can read the calendar.

### Photo of the day
1. In the Photos app, make a **Shared Album** with the photos you want.
2. Open the album > People icon > turn on **Public Website** and copy the link.
3. Put it in `ICLOUD_ALBUM_URL`. Optional: `DASH_PHOTO_TITLE`, `DASH_PHOTO_CAPTION`, and a
   "days since" badge with `DASH_COUNT_SINCE` (a date like `2022-06-18`) and `DASH_COUNT_LABEL`.

### Second clock
`DASH_SECOND_TZ` (like `America/Los_Angeles`), `DASH_SECOND_CITY` and `DASH_SECOND_LABEL`.

### Health, sleep and workouts (iPhone only)
This one takes about 15 more minutes and needs a free Supabase account.

1. Go to [supabase.com](https://supabase.com), sign up, and create a **New project** (any name,
   pick a strong database password and keep it somewhere safe).
2. In the project, open **SQL Editor** > **New query**. Open `supabase/setup.sql` in this
   repository, copy all of it, paste it in and press **Run**. It should say "Success".
3. In Supabase, open **Project Settings** > **API Keys** (or **Data API**):
   - Copy the **Project URL** into Vercel as `SUPABASE_URL`.
   - Copy the **secret** (or `service_role`) key into Vercel as `SUPABASE_SERVICE_ROLE_KEY`.
     Never share this key or paste it anywhere else.
4. Make up another long random string and save it in Vercel as `HEALTH_WEBHOOK_SECRET`. Redeploy.
5. On your iPhone, get **Health Auto Export** from the App Store (the automations need its Premium plan).
   Add an automation:
   - Type: **REST API**
   - URL: `https://my-dashboard.vercel.app/api/health`
   - Header: name `Authorization`, value `Bearer ` followed by your `HEALTH_WEBHOOK_SECRET`
   - Format: **JSON**, Data: **Health Metrics** (all), sync daily
   - Add a second automation the same way with Data Type **Workouts**.
6. Optional: your whole history. In the Health app, tap your picture > **Export All Health Data**,
   save the zip, then on the dashboard's Health card tap **Import Health history** and pick the file.
7. Optional weight goal: `DASH_GOAL_WEIGHT_LB` and `DASH_GOAL_DATE`.

Already set up Supabase before the Bills and budget card existed? Run `supabase/setup.sql` once more.
It only adds what's missing.

Your training plan lives in `lib/workouts.ts`. It starts as a sample week; ask someone
comfortable with code to change it, or edit it right on GitHub (pencil icon).

### Bills and budget
Needs the Supabase steps above (the same `setup.sql` creates its tables). Then, on the dashboard's
**Bills & budget** card:
- **+ Bill:** add each monthly bill with its amount and the day of the month it's due (1 to 31).
  Tap a bill to mark it paid for this month. Bills reset to unpaid each new month.
- **Set budget:** type what you want to spend this month. The card shows what's left and about how
  much a day that leaves.
- **+ Spending:** add what you spend as you go, with an optional note.

Nothing connects to a bank. You type it all in, and it's stored only in your own Supabase project.

### Blink cameras
Needs the Supabase steps above. Open `https://my-dashboard.vercel.app/blink` on an unlocked screen
and sign in with your Blink email, password and the code Blink sends. Your password is used once
and never stored. Snapshots and motion clips then show on the **Home** page (tap the clock).

### Reading list and Top tea
The news feeds are listed in `lib/config.ts` (`feeds` and `topFeeds`). Any RSS feed works.

## If something looks wrong

- **A card says "Not connected yet":** that add-on isn't set up, or you haven't redeployed since adding it.
- **The page says it's locked:** open the address with `?key=` and your key once on that screen.
- **Weather shows the wrong city:** tap the location button on the weather card to use this
  screen's location, or fix `DASH_LAT` / `DASH_LON`.
- **Changed a variable and nothing happened:** redeploy (step 3).
