/**
 * GET /api/sea?at=50.42,-5.11   the waves off a beach: now, and the highest on each of the last seven days
 *
 * From the WaveWatch III model of the whole world's seas, run by NOAA and the University of Hawaii and given out by PacIOOS: free to use
 * and pass on, with credit. A new run comes about once a day, so everybody asking about the same beach shares one answer for three hours.
 * Only where the beach is gets passed on. The model has a point every half a degree, so these are the waves out at sea, not in the bay.
 */
import { zoneAt } from "./_lib/towns.js";
import { clockIn } from "./_lib/norway.js";

const HOUR = 36e5, STEP = 0.5, FAR = 70; // km: further than this and it isn't a beach
const HOMES = ["https://pae-paha.pacioos.hawaii.edu/erddap", "https://upwell.pfeg.noaa.gov/erddap"];
const reply = (body, status = 200, keep = 0) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": keep ? `public, max-age=600, s-maxage=${keep}, stale-while-revalidate=${keep}` : "no-store" } });

/** The points around a place, as [south, north, west, east]. Its map runs from 0 to 359.5, so a place near Greenwich needs two pieces. */
export function around(lat, lng) {
  const y = Math.round(lat / STEP) * STEP, x = Math.round(((lng + 360) % 360) / STEP) * STEP, south = Math.max(-77.5, y - 1), north = Math.min(77.5, y + 1), west = x - 1, east = x + 1;
  if (west < 0) return [[south, north, west + 360, 359.5], [south, north, 0, east]];
  if (east > 359.5) return [[south, north, west, 359.5], [south, north, 0, east - 360]];
  return [[south, north, west, east]];
}

async function ask([south, north, west, east], from, to, get) {
  const span = (a, b, step = 1) => `[(${a}):${step}:(${b})]`, q = `Thgt${span(from, to, 3)}[(0.0)]${span(south, north)}${span(west, east)}`;
  let last;
  for (const home of HOMES) {
    try {
      const r = await get(`${home}/griddap/ww3_global.json?${encodeURIComponent(q)}`, { headers: { "user-agent": "Finiboo, fini.boo" }, signal: AbortSignal.timeout(7000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return (await r.json()).table;
    } catch (e) { last = e; }
  }
  throw last;
}

const km = (lat, lng, y, x) => { const across = ((x - lng + 540) % 360) - 180; return 111 * Math.hypot(y - lat, across * Math.cos((lat * Math.PI) / 180)); };

/** The nearest point that is sea. Null when there is none near enough. */
export function readSea(tables, { lat, lng, zone }, now = Date.now()) {
  const points = new Map();
  for (const { columnNames, rows } of tables) {
    const [t, y, x, h] = ["time", "latitude", "longitude", "Thgt"].map((c) => columnNames.indexOf(c));
    for (const r of rows) if (Number.isFinite(r[h])) { const key = `${r[y]},${r[x]}`; points.set(key, [...(points.get(key) ?? []), [Date.parse(r[t]), r[h]]]); }
  }
  const near = [...points].map(([key, waves]) => ({ far: km(lat, lng, ...key.split(",").map(Number)), waves })).filter((p) => p.far <= FAR).sort((a, b) => a.far - b.far)[0];
  if (!near) return null;
  const ahead = clockIn(zone), days = {}, is = near.waves.reduce((a, b) => (Math.abs(b[0] - now) < Math.abs(a[0] - now) ? b : a));
  if (Math.abs(is[0] - now) > 6 * HOUR) throw new Error("old waves");
  for (const [t, h] of near.waves) { const d = new Date(t + ahead(t) * 6e4).toISOString().slice(0, 10); days[d] = Math.max(days[d] ?? 0, h); }
  const last = Object.keys(days).sort().filter((d) => d <= new Date(now + ahead(now) * 6e4).toISOString().slice(0, 10)).slice(-7);
  return { current: { wave_height: is[1] }, daily: { time: last, wave_height_max: last.map((d) => Math.round(days[d] * 100) / 100) } };
}

export async function GET(request) {
  const at = /^(-?\d{1,2}\.\d\d),(-?\d{1,3}\.\d\d)$/.exec(new URL(request.url).searchParams.get("at") ?? ""), lat = Number(at?.[1]), lng = Number(at?.[2]);
  if (!at || Math.abs(lat) > 77 || Math.abs(lng) > 180) return reply({ error: "Which beach?" }, 400);
  try {
    const now = Math.floor(Date.now() / HOUR) * HOUR, iso = (t) => new Date(t).toISOString().replace(".000", "");
    const [zone, ...tables] = await Promise.all([zoneAt(lat, lng), ...around(lat, lng).map((box) => ask(box, iso(now - 7 * 24 * HOUR), iso(now + 3 * HOUR), fetch))]);
    return reply(readSea(tables, { lat, lng, zone }, now) ?? { current: { wave_height: null } }, 200, 3 * 3600);
  } catch (e) {
    console.warn("sea:", String(e?.message ?? e).slice(0, 80));
    return reply({ error: "The sea can't be reached just now" }, 502);
  }
}
