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

## Anything that says "Connect"

Cards that aren't set up yet have a **Connect** button (or say **Tap to connect**). Tap it and
follow the steps on screen. Nothing needs code.

- **Calendar** and **Photos:** copy a link from your iPhone and paste it in. Works on the shared link.
- **Apple Health** (sleep, steps, workouts) and **Blink cameras:** these keep private data, so they
  need **your own copy** of the dashboard with your own password and database. The Connect screen
  has a **Make my own copy** button that does it for you (about 10 minutes, free).
- **Morning email digest:** needs your own Claude account. Skip it; a reading list and a to-do list
  show instead.

### What costs money
- The dashboard, Vercel (website) and Supabase (database): **free**.
- **Health Auto Export** (only for Apple Health): free to download; sending data automatically
  needs its Premium upgrade, $1.99 a month, $6.99 a year or $24.99 once (US App Store).

## Your own copy (only for Apple Health or Blink)

1. Tap **Connect** on the Health card, then **Make my own copy**
   ([or this link](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fheadhuncho1234%2Fhome-dashboard-template&project-name=my-dashboard&repository-name=my-dashboard&env=DASH_ACCESS_KEY&envDescription=Make%20up%20a%20password%20for%20your%20dashboard.%20You%27ll%20type%20it%20once%20on%20each%20screen.&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22supabase%22%2C%22productSlug%22%3A%22supabase%22%2C%22protocol%22%3A%22storage%22%7D%5D)).
2. Sign up with **Continue with GitHub** (it helps you make a free account if needed).
3. When it asks for **DASH_ACCESS_KEY**, make up a password for your dashboard. Write it down.
4. When it asks to add **Supabase**, pick the **free** plan.
5. Tap **Deploy** and wait about 2 minutes. When you see confetti, open your new site.
6. Type your password, do the **Make it yours** screen, then tap **Connect** on the Health card again.

Save your new site's address (it ends in `.vercel.app`). That's your dashboard from now on.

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

## If something looks off

- **The Setup screen keeps coming back:** this screen may be in private browsing. Use a normal tab.
- **I made my own copy and my bills are gone:** bills typed on the shared link stay there. Add them again on your copy; from then on every screen shares them.
- **My bills disappeared:** they're saved per screen and per browser. Check you're on the same screen
  and browser you added them in. Clearing the browser's data also clears them.
- **The clock is wrong:** check the screen's own time zone setting; the dashboard follows it.
