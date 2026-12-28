/**
 * GET /api/weather?at=51.51,-0.13   the days ahead over a place, hour by hour, in its own time
 * GET /api/weather?q=leeds          towns with that name
 *
 * Kept at the edge until Norway has a new one, so everybody asking about the same place costs one lookup. Two decimals is about a
 * kilometre: neighbours share an answer, and nobody's street is in it. Nothing about who is asking is passed on.
 */
import { askNorway, readNorway } from "./_lib/norway.js";
import { findTowns, zoneAt } from "./_lib/towns.js";

const reply = (body, status = 200, keep = 0) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": keep ? `public, max-age=${Math.min(keep, 600)}, s-maxage=${keep}, stale-while-revalidate=${keep}` : "no-store" } });

export async function GET(request) {
  const url = new URL(request.url), q = (url.searchParams.get("q") ?? "").trim().slice(0, 60), at = /^(-?\d{1,2}\.\d\d),(-?\d{1,3}\.\d\d)$/.exec(url.searchParams.get("at") ?? "");
  try {
    if (q) return reply({ found: await findTowns(q) }, 200, 86400);
    const lat = Number(at?.[1]), lng = Number(at?.[2]);
    if (!at || Math.abs(lat) > 90 || Math.abs(lng) > 180) return reply({ error: "Which place?" }, 400);
    const now = Date.now(), [got, zone] = await Promise.all([askNorway(lat, lng, fetch, now), zoneAt(lat, lng)]);
    return reply(readNorway(got.raw, { lat, lng, zone }, now), 200, Math.max(300, Math.min(3600, Math.round((got.until - now) / 1000))));
  } catch (e) {
    console.warn("weather:", String(e?.message ?? e).slice(0, 80));
    return reply({ error: "The weather can't be reached just now" }, 502);
  }
}
