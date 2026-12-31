# Your home dashboard: setup

No coding, no passwords to make up, no settings to type in.

## Easiest: someone sends you a link

If a friend already put the dashboard online, they send you its address
(like `https://something.vercel.app`). Then:

1. Open the link on your iPad, phone, computer or Echo Show.
2. The **Make it yours** screen opens. Type your first name, find your city, and tap the colors you like.
3. Tap **Save and open my dashboard**. Done.

Everything you set and type (your name, city, colors, bills) is saved **on that screen only**.
Nobody else who opens the same link sees it. Using a second screen? Open the link there and do
the same three steps.

## Or: your own copy (about 10 minutes)

You need a free GitHub account and a free Vercel account.

1. Open **README.md** in this repository and press the black **Deploy** button.
2. Vercel asks you to sign in. Choose **Continue with GitHub** and make a GitHub account if you don't have one.
3. Vercel shows a box called **Create Git Repository**. Leave the name as it is and press **Create**.
4. Wait about a minute. When you see confetti, press **Continue to Dashboard**, then the picture of your site.
   The **Make it yours** screen opens. Do the three steps above.

Save the address Vercel gives you (it ends in `.vercel.app`). That's your dashboard.

## Put it on your screen

- **iPad or iPhone:** open your dashboard in **Safari**, tap the **Share** button (square with an arrow),
  scroll down and tap **Add to Home Screen**, then **Add**. It now opens full screen, like an app.
- **Echo Show 15:** say "Alexa, open Silk", go to your dashboard's address, then tap the bookmark
  icon to save it. To keep the screen on, open Settings > Display and turn off the screen timeout.
- **Computer:** bookmark it.

## Using it

- **Colors:** tap **Colors** at the bottom of the screen any time. Pick one; it changes right away.
- **Bills & budget:** tap **+ Bill** to add each monthly bill (name, amount, the day it's due).
  Tap a bill when it's paid. Tap **Set budget** for the month, and **+ Spending** as you spend.
  Bills reset to unpaid each month. Nothing connects to your bank.
- **Weather:** if it shows the wrong city, tap the location button on the weather card, or change it in Setup.
- **Change your name, city, calendar or photos:** tap **Colors**, then **Change name, city and more**.

## Optional extras

You can add these in Setup (tap **+ Add your calendar or photos**):

- **Your calendar.** On iPhone: Calendar app > **Calendars** > ⓘ next to a calendar > turn on
  **Public Calendar** > **Share Link** > **Copy**, then paste it in Setup.
  On Google Calendar (computer): Settings > your calendar > **Secret address in iCal format**.
  Keep this link private: anyone who has it can read that calendar.
- **Photo of the day.** Photos app > make a **Shared Album** > tap the People icon > turn on
  **Public Website** > **Share Link** > **Copy**, then paste it in Setup.

These need a little more setup by someone comfortable with tech. Skip them if you like; the
dashboard works without them:

- Sleep, steps and workouts from Apple Health, with bills shared across all your screens
  (needs a free Supabase database, see "For whoever set this up" in README.md)
- Blink camera snapshots

## If something looks off

- **The Setup screen keeps coming back:** this screen may be in private browsing. Use a normal tab.
- **My bills disappeared:** they're saved per screen and per browser. Check you're on the same screen
  and browser you added them in. Clearing the browser's data also clears them.
- **The clock is wrong:** check the screen's own time zone setting; the dashboard follows it.
