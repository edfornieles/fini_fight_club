/**
 * The forecast from MET Norway (api.met.no): the whole world, about nine days ahead, free for anyone who gives credit (CC BY 4.0).
 * Their rules shape this file: say who is asking, never ask again before the last answer runs out, and stay under 20 a second.
 * The phone app reads the same service the same way, in widget/android (Norway.java).
 */
const HOUR = 36e5, SAYS = "Finiboo, fini.boo";

/** Its names for the weather, as the WMO numbers that src/lib/weather.ts reads. */
export function codeOf(symbol) {
  const s = symbol.replace(/_(day|night|polartwilight)$/, ""), light = s.startsWith("light"), heavy = s.startsWith("heavy"), showers = s.includes("showers");
  if (s.includes("thunder")) return 95;
  if (s.includes("sleet")) return light ? 61 : heavy ? 65 : 63; // wet and cold; `sleet` says the rest
  if (s.includes("snow")) return showers ? (heavy ? 86 : 85) : light ? 71 : heavy ? 75 : 73;
  if (s.includes("rain")) return showers ? (light ? 80 : heavy ? 82 : 81) : light ? 61 : heavy ? 65 : 63;
  return { fog: 45, cloudy: 3, partlycloudy: 2, fair: 1 }[s] ?? 0;
}

/** How high the sun is, in degrees. The same sums as src/lib/dayparts.ts. */
function sunHeight(t, lat, lng) {
  const rad = Math.PI / 180, days = t / 864e5 - 10957.5, mean = (357.529 + 0.98560028 * days) * rad;
  const along = (280.459 + 0.98564736 * days + 1.915 * Math.sin(mean) + 0.02 * Math.sin(2 * mean)) * rad, tilt = 23.439 * rad;
  const up = Math.asin(Math.sin(tilt) * Math.sin(along)), across = Math.atan2(Math.cos(tilt) * Math.sin(along), Math.cos(along)) / rad;
  return Math.asin(Math.sin(lat * rad) * Math.sin(up) + Math.cos(lat * rad) * Math.cos(up) * Math.cos((280.46061837 + 360.98564736629 * days + lng - across) * rad)) / rad;
}

/** The minutes a place's clock is ahead of UTC at that moment. */
export function clockIn(zone) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  return (t) => {
    const p = Object.fromEntries(f.formatToParts(t).map((x) => [x.type, x.value]));
    return Math.round((Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}Z`) - Math.floor(t / 6e4) * 6e4) / 6e4);
  };
}

const round = (n) => Math.round(n * 10) / 10;

/** An entry for every hour, in the place's own time, though from the third day on Norway only speaks every six. */
export function readNorway(raw, { lat, lng, zone }, now = Date.now()) {
  const steps = (raw?.properties?.timeseries ?? []).map((s) => ({ t: Date.parse(s.time), ...s.data })), ahead = clockIn(zone), hours = [], sun = {};
  steps.forEach((a, i) => {
    const b = steps[i + 1], next = a.next_1_hours ?? a.next_6_hours, x = a.instant?.details, y = b?.instant?.details;
    if (!next || !x || !y || !Number.isFinite(x.air_temperature) || b.t - a.t > 12 * HOUR) return;
    const symbol = next.summary?.symbol_code ?? "", known = next.details ?? {}, long = a.next_1_hours ? 1 : 6;
    for (let t = a.t; t < b.t; t += HOUR) {
      const way = (t - a.t) / (b.t - a.t), at = (key) => (Number.isFinite(x[key]) ? (Number.isFinite(y[key]) ? x[key] + (y[key] - x[key]) * way : x[key]) : null);
      const temp = at("air_temperature"), wind = at("wind_speed") ?? 0, cloud = at("cloud_area_fraction") ?? 50, gust = at("wind_speed_of_gust"), day = sunHeight(t + HOUR / 2, lat, lng) > -0.8;
      const vapour = ((at("relative_humidity") ?? 70) / 100) * 6.105 * Math.exp((17.27 * temp) / (237.7 + temp));
      hours.push({
        at: new Date(t + ahead(t) * 6e4).toISOString().slice(0, 13), temp: round(temp), feels: round(temp + 0.33 * vapour - 0.7 * wind - 4), // the Australian formula
        code: codeOf(symbol), sleet: symbol.includes("sleet"), day,
        chance: known.probability_of_precipitation == null ? null : Math.round(known.probability_of_precipitation), mm: Math.round(((known.precipitation_amount ?? 0) / long) * 100) / 100,
        wind: Math.round(wind * 3.6), gust: gust == null ? null : Math.round(gust * 3.6), // outside the Nordic countries it doesn't say
        ...(long > 1 && known.air_temperature_max != null ? { hi: known.air_temperature_max, lo: known.air_temperature_min } : {}), // the readings six hours apart miss the top of the day
        uv: day ? round((x.ultraviolet_index_clear_sky ?? 0) * (1 - (0.6 * cloud) / 100)) : 0,
      });
    }
  });
  if (!hours.length) throw new Error("an empty forecast");
  const offset = ahead(now), midnight = Math.floor((now + offset * 6e4) / 864e5) * 864e5 - offset * 6e4;
  for (let d = 0; d < 3; d++) {
    const date = new Date(midnight + d * 864e5 + offset * 6e4).toISOString().slice(0, 10), up = (m) => sunHeight(midnight + d * 864e5 + m * 6e4, lat, lng) > -0.833;
    const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    let rise, set;
    for (let m = 1; m < 1440; m++) if (up(m) !== up(m - 1)) up(m) ? (rise = clock(m)) : (set = clock(m));
    if (rise && set) sun[date] = { rise, set };
  }
  return { offset, hours, sun };
}

const kept = new Map(), asked = [];
/** Norway's own answer for a place, and when it runs out. */
export async function askNorway(lat, lng, get = fetch, now = Date.now()) {
  const key = `lat=${lat.toFixed(2)}&lon=${lng.toFixed(2)}`, had = kept.get(key);
  if (had && now < had.until) return had;
  // Each copy of this function counts only its own, so this is far under what they allow.
  while (asked.length && asked[0] < now - 1000) asked.shift();
  if (asked.length >= 5) { if (had) return had; throw new Error("too many at once"); }
  asked.push(now);
  try {
    const r = await get(`https://api.met.no/weatherapi/locationforecast/2.0/complete?${key}`, { headers: { "user-agent": SAYS, ...(had?.changed ? { "if-modified-since": had.changed } : {}) }, signal: AbortSignal.timeout(6000) });
    if (r.status !== 304 && !r.ok) throw new Error(`HTTP ${r.status}`);
    const next = { raw: r.status === 304 && had ? had.raw : await r.json(), changed: r.headers.get("last-modified") ?? "", until: Math.max(Date.parse(r.headers.get("expires") ?? "") || 0, now + HOUR / 2) };
    kept.delete(key); kept.set(key, next);
    if (kept.size > 60) kept.delete(kept.keys().next().value);
    return next;
  } catch (e) {
    if (had && now - had.until < 6 * HOUR) return had; // an older forecast is still a forecast
    throw e;
  }
}
