import { NextResponse, type NextRequest } from "next/server";
import { pickTheme } from "@/lib/config";

// The dashboard shows your calendar, photos and health data, so it is locked
// behind DASH_ACCESS_KEY. Open it once as /?key=YOUR_KEY on each screen; a cookie
// keeps that screen unlocked for a year. A home-screen shortcut can keep ?key= in it. /api/health and /api/digest have their own secrets.
const COOKIE = "dash_key";

export function proxy(req: NextRequest) {
  // ?theme=sage (or blush, ocean, lavender, sunset) saves a color theme for this screen and
  // reloads without it. ?theme=default goes back to DASH_THEME.
  const t = req.nextUrl.searchParams.get("theme")?.toLowerCase();
  if (t) {
    const url = req.nextUrl.clone();
    url.searchParams.delete("theme");
    const res = NextResponse.redirect(url);
    if (t === "default") res.cookies.delete("dash_theme");
    else if (pickTheme(t) === t) res.cookies.set("dash_theme", t, { sameSite: "lax", maxAge: 60 * 60 * 24 * 365, path: "/" });
    return res;
  }
  const res = gate(req);
  // First visit on a screen: open the Setup screen once (skipped if DASH_NAME is set in Vercel).
  if (req.nextUrl.pathname === "/" && !req.cookies.get("dash_setup") && !process.env.DASH_NAME && res.headers.get("x-middleware-rewrite") === null && res.status === 200) {
    const url = req.nextUrl.clone();
    url.pathname = "/setup";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return res;
}

function gate(req: NextRequest) {
  const key = process.env.DASH_ACCESS_KEY;
  const { pathname, searchParams } = req.nextUrl;
  if (pathname.startsWith("/api/health") || pathname.startsWith("/api/digest") || pathname === "/api/unlock" || pathname === "/locked" || pathname === "/demo" || pathname === "/demo/home" || pathname === "/demo/history" || pathname === "/demo/workout" || pathname.startsWith("/icons/") || pathname.startsWith("/sun/") || pathname === "/icon.svg" || pathname === "/manifest.webmanifest") return NextResponse.next();
  if (!key) return NextResponse.next(); // page itself hides personal cards until a key is set

  const given = searchParams.get("key");
  if (given === key) {
    // No redirect, so a home-screen shortcut saved from this link keeps working.
    const res = NextResponse.next();
    res.cookies.set(COOKIE, key, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365, path: "/" });
    return res;
  }
  if (req.cookies.get(COOKIE)?.value === key) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = "/locked";
  url.search = "";
  return NextResponse.rewrite(url, { status: 401 });
}

export const config = { matcher: ["/((?!_next/|favicon).*)"] };
