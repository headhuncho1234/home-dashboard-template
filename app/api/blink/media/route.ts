import { NextResponse, type NextRequest } from "next/server";
import { blinkFetch, session } from "@/lib/blink/client";

// Streams a Blink snapshot or clip to the dashboard. Behind the access-key gate.
// iPad Safari only plays video that answers byte ranges with 206, and Blink's
// clip server ignores ranges, so clips are fetched whole and sliced here.
export const dynamic = "force-dynamic";

const OK_PATH = /^\/(api\/v\d+\/media\/|api\/v\d+\/accounts\/\d+\/media\/|media\/)/;
const CHUNK = 4 * 1024 * 1024;
const cache = new Map<string, { at: number; type: string; buf: Uint8Array<ArrayBuffer> }>();

function sniff(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50) return "image/png";
  if (b.length > 8 && String.fromCharCode(b[4], b[5], b[6], b[7]) === "ftyp") return "video/mp4";
  return null;
}

async function load(path: string) {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < 5 * 60_000) return hit;
  const s = await session();
  if (!s) return { error: 409 as const };
  // Media-list thumbnails come without an extension; Blink wants ".jpg" on them.
  const tries = [path];
  if (/clip/i.test(path) && !/\.mp4$/i.test(path)) tries.push(`${path}.mp4`);
  if (!/\.(mp4|jpe?g|png)(\?|$)/i.test(path) && !path.includes("?ts=")) tries.push(`${path}.jpg`);
  for (const p of tries) {
    const res = await blinkFetch(s, p, { headers: { accept: "*/*" } });
    if (!res.ok) continue;
    const buf = new Uint8Array(await res.arrayBuffer()) as Uint8Array<ArrayBuffer>;
    const type = sniff(buf);
    if (!type) continue; // JSON or an error page, not media
    const item = { at: Date.now(), type, buf };
    if (cache.size > 40) cache.delete(cache.keys().next().value!);
    cache.set(path, item);
    return item;
  }
  return { error: 404 as const };
}

export async function GET(req: NextRequest) {
  const path = req.nextUrl.searchParams.get("p") ?? "";
  if (!OK_PATH.test(path) || path.includes("..")) return new NextResponse("Bad path", { status: 400 });
  const m = await load(path);
  if ("error" in m) return new NextResponse(m.error === 409 ? "Blink isn't signed in" : "Not available", { status: m.error });

  const size = m.buf.byteLength;
  const base = { "content-type": m.type, "accept-ranges": "bytes", "cache-control": "private, max-age=300" };
  const range = req.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  if (range) {
    let start = range[1] ? Number(range[1]) : size - Number(range[2]);
    let end = range[1] && range[2] ? Number(range[2]) : size - 1;
    if (!range[1]) end = size - 1;
    start = Math.max(0, start);
    end = Math.min(end, size - 1, start + CHUNK - 1); // Vercel caps a reply near 4.5 MB
    if (start > end) return new NextResponse(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
    return new NextResponse(m.buf.slice(start, end + 1), {
      status: 206,
      headers: { ...base, "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) },
    });
  }
  if (size > CHUNK) {
    return new NextResponse(m.buf.slice(0, CHUNK), { status: 206, headers: { ...base, "content-range": `bytes 0-${CHUNK - 1}/${size}`, "content-length": String(CHUNK) } });
  }
  return new NextResponse(m.buf, { status: 200, headers: { ...base, "content-length": String(size) } });
}
