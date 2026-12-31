"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Tells the server this screen's time zone, so the clock and "today" are right with no setup.
export default function TzSync() {
  const router = useRouter();
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!tz) return;
    const have = document.cookie.split("; ").find((c) => c.startsWith("dash_tz="))?.split("=")[1];
    if (have && decodeURIComponent(have) === tz) return;
    document.cookie = `dash_tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }, [router]);
  return null;
}
