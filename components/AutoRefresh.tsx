"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Re-renders the server data every few minutes without a full page reload.
export default function AutoRefresh({ minutes = 10 }: { minutes?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => router.refresh(), minutes * 60_000);
    return () => clearInterval(id);
  }, [router, minutes]);
  return null;
}
