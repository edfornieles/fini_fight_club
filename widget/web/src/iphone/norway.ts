/** The forecast from MET Norway (api.met.no), kept on the phone: Norway.java and Forecasts.java for the iPhone. It only looks ahead, so the
 *  phone keeps the hours that have gone by and a line for each finished day, and that is where "day 6 of rain" comes from. */
import { sunAt } from "../../../../src/lib/dayparts";

type Json = Record<string, any>;
type Step = { time: string; data: Json };
export type Kept = { hours: Step[]; /** Rain, snow, sunshine and daylight of each day that's over. */ days: Record<string, (number | null)[]>; /** Not before this, in milliseconds. */ next?: number; /** When this was fetched. */ got?: number; changed?: string; zone?: string };
/** Fetches a page, unless it hasn't changed since `since`: then `text` is null. `next` is when there may be a new one. */
export type Fetch = (url: string, since: string) => Promise<{ text: string | null; changed: string; next: number }>;
export type Files = { load(name: string): string | null; save(name: string, text: string): void };
export type Sky = (lat: number, lng: number, past: number, ahead: number, now: Date) => Promise<Json>;

const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR, PAST = 60;
const round = (v: number) => Math.round(v * 10) / 10, two = (n: number) => String(n).padStart(2, "0");
const nextDay = (d: string, by = 1) => new Date(Date.parse(`${d}T00:00Z`) + by * DAY).toISOString().slice(0, 10);

// ---- clocks. A zone is a name, or hours ahead of Greenwich such as "-3" out at sea.

const clocks = new Map<string, Intl.DateTimeFormat>();
/** How far its clocks are ahead of Greenwich, in milliseconds. */
export function ahead(zone: string, at: number): number {
  if (/^-?\d+$/.test(zone)) return Number(zone) * HOUR;
  let f = clocks.get(zone);
  if (!f) clocks.set(zone, (f = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" })));
  const p: Record<string, number> = {};
  for (const { type, value } of f.formatToParts(at)) p[type] = Number(value);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(at / MINUTE) * MINUTE;
}
const wall = (zone: string, at: number) => new Date(at + ahead(zone, at)).toISOString().slice(0, 16);
function midnight(d: string, zone: string) {
  const there = Date.parse(`${d}T00:00Z`), guess = there - ahead(zone, there);
  return there - ahead(zone, guess);
}

// ---- hours

const KEYS = ["temperature_2m", "apparent_temperature", "precipitation_probability", "precipitation", "snowfall", "weather_code", "cloud_cover", "visibility", "wind_speed_10m", "wind_gusts_10m", "wind_direction_10m", "relative_humidity_2m", "uv_index"] as const;
type Hour = { temp: number; damp: number; cloud: number; wind: number; gust: number; from: number; wet: number; high: number; low: number; chance: number | null; uv: number | null; code: number; told: boolean };
/** Centimetres lying, from millimetres of water. */
const snowOf = (h: Hour) => ((h.code >= 71 && h.code <= 77) || h.code === 85 || h.code === 86 ? round(h.wet * 0.7) : 0);
/** In the words and units forecast.ts uses, in the order of KEYS. */
function values(h: Hour): (number | null)[] {
  const vapour = (h.damp / 100) * 6.105 * Math.exp((17.27 * h.temp) / (237.7 + h.temp)), feels = h.temp + 0.33 * vapour - (0.7 * h.wind) / 3.6 - 4; // the Australian formula
  return [round(h.temp), round(feels), h.chance, round(h.wet), snowOf(h), h.code, Math.round(h.cloud), h.code === 45 ? 500 : null, round(h.wind), round(h.gust), Math.round(h.from), Math.round(h.damp), h.uv];
}
const num = (o: Json | undefined, k: string, or = NaN) => (typeof o?.[k] === "number" ? (o[k] as number) : or);

/** What it says about any moment, though further ahead it only speaks every six hours. */
class Hours {
  readonly at: number[];
  private readonly all: Json[];
  constructor(steps: Step[]) {
    const sorted = steps.map((s) => ({ t: Date.parse(s.time), d: s.data })).sort((a, b) => a.t - b.t).filter((s, i, l) => s.t !== l[i + 1]?.t);
    this.at = sorted.map((s) => s.t);
    this.all = sorted.map((s) => s.d);
  }
  get(t: number): Hour | null {
    let lo = 0, hi = this.at.length; // the last one at or before it
    while (lo < hi) { const m = (lo + hi) >> 1; if (this.at[m] <= t) lo = m + 1; else hi = m; }
    const i = lo - 1;
    if (i < 0 || lo >= this.at.length || this.at[lo] - this.at[i] >= 13 * HOUR) return null; // before it, after it, or in a gap we slept through
    const a = this.all[i], x = a.instant?.details, y = this.all[lo].instant?.details, one = a.next_1_hours, next = one ?? a.next_6_hours;
    if (!x || !y || !next) return null;
    const way = (t - this.at[i]) / (this.at[lo] - this.at[i]), mid = (k: string, or: number) => { const p = num(x, k), q = num(y, k), v = Number.isNaN(q) ? p : p + (q - p) * way; return Number.isNaN(v) ? or : v; };
    const temp = mid("air_temperature", NaN);
    if (Number.isNaN(temp)) return null;
    const cloud = mid("cloud_area_fraction", 50), wind = mid("wind_speed", 0) * 3.6, gust = mid("wind_speed_of_gust", NaN), told = !Number.isNaN(gust), d = next.details as Json | undefined, uv = num(x, "ultraviolet_index_clear_sky"), chance = num(d, "probability_of_precipitation");
    return {
      temp, damp: mid("relative_humidity", 70), cloud, wind, told, from: num(x, "wind_from_direction", 0), gust: Math.max(wind, told ? gust * 3.6 : wind * 1.5), // outside the Nordic countries it doesn't say
      uv: Number.isNaN(uv) ? null : round(uv * (1 - (0.6 * cloud) / 100)), wet: num(d, "precipitation_amount", 0) / (one ? 1 : 6), chance: Number.isNaN(chance) ? null : Math.round(chance),
      high: one ? NaN : num(d, "air_temperature_max"), low: one ? NaN : num(d, "air_temperature_min"), code: codeOf(next.summary?.symbol_code ?? ""),
    };
  }
}

/** Its names for the weather (api.met.no/weatherapi/weathericon), as the WMO numbers the rest of the app reads. */
export function codeOf(symbol: string): number {
  const s = symbol.replace(/_(day|night|polartwilight)$/, ""), light = s.startsWith("light"), heavy = s.startsWith("heavy"), showers = s.includes("showers");
  if (s.includes("thunder")) return 95;
  if (s.includes("sleet")) return 66;
  if (s.includes("snow")) return showers ? (heavy ? 86 : 85) : light ? 71 : heavy ? 75 : 73;
  if (s.includes("rain")) return showers ? (light ? 80 : heavy ? 82 : 81) : light ? 61 : heavy ? 65 : 63;
  return ({ fog: 45, cloudy: 3, partlycloudy: 2, fair: 1 } as Record<string, number>)[s] ?? 0;
}

/** A day in the town, midnight to midnight, as far as it is known. */
function dayOf(all: Hours, date: string, zone: string, lat: number, lng: number, always: boolean) {
  const from = midnight(date, zone), hours = Array.from({ length: 24 }, (_, h) => all.get(from + h * HOUR)), known = hours.filter((h): h is Hour => !!h), up = (at: number) => sunAt(new Date(at), { lat, lng }).height;
  let light = 0, sun = 0, was = false, rise = "", set = "";
  if (always || known.length) for (let m = 0; m < 1440; m++) {
    const now = up(from + m * MINUTE) > -0.833, clock = `${date}T${two(Math.floor(m / 60))}:${two(m % 60)}`;
    if (now) light += 60;
    if (now !== was && m > 0) { if (now) rise = clock; else set = clock; }
    was = now;
  }
  hours.forEach((x, h) => { if (x && up(from + h * HOUR + 30 * MINUTE) > 0) sun += Math.round(3600 * (1 - x.cloud / 100)); });
  const most = (f: (h: Hour) => number | null) => known.reduce<number | null>((n, h) => { const v = f(h); return v === null || Number.isNaN(v) ? n : n === null ? v : Math.max(n, v); }, null), add = (f: (h: Hour) => number) => known.reduce((n, h) => n + f(h), 0);
  const high = most((h) => (Number.isNaN(h.high) ? h.temp : Math.max(h.temp, h.high))), low = most((h) => -(Number.isNaN(h.low) ? h.temp : Math.min(h.temp, h.low)));
  return {
    hours, known: known.length, light, sun, rise, set, code: most((h) => h.code), high: high === null ? null : round(high), low: low === null ? null : round(-low), wet: add((h) => h.wet), snow: add(snowOf),
    wind: most((h) => round(h.wind)), gust: most((h) => round(h.gust)), chance: most((h) => h.chance), uv: most((h) => h.uv),
  };
}

/** What is kept for a town, once a new forecast has come in. */
export function merge(old: Kept | null, fresh: Json, now: number, lat: number, lng: number, zone: string): Kept {
  const series = fresh.properties.timeseries as Step[], first = Date.parse(series[0]?.time), today = wall(zone, now).slice(0, 10), days = { ...old?.days };
  if (Number.isNaN(first)) throw new Error("an empty forecast");
  if (old?.hours.length) {
    // Days that are over become one line each. A day we mostly missed isn't one we remember.
    const past = new Hours(old.hours);
    for (let d = wall(zone, past.at[0]).slice(0, 10); d < today; d = nextDay(d)) {
      const x = dayOf(past, d, zone, lat, lng, false);
      if (x.known >= 18 && !(days[d] && x.known < 24)) days[d] = [x.wet, x.snow, x.sun, x.light];
    }
  }
  const oldest = nextDay(today, -PAST);
  for (const d of Object.keys(days)) if (d < oldest) delete days[d];
  // Two days back is enough, and one before that, for when it stands for six hours.
  return { hours: [...(old?.hours ?? []).filter((h) => Date.parse(h.time) < first && Date.parse(h.time) >= now - 50 * HOUR), ...series], days };
}
/** Does it still say anything about this minute? */
export const covers = (kept: Kept, now: number) => kept.hours?.length > 1 && new Hours(kept.hours).get(now) !== null;

/** The same shape as forecast.ts's Forecast: `past` days, then `next` of them beginning with today, in the town's own time. */
export function forecast(kept: Kept, now: number, past: number, next: number, lat: number, lng: number, zone: string): Json {
  const all = new Hours(kept.hours), is = all.get(now), today = wall(zone, now).slice(0, 10);
  if (!is) throw new Error("no forecast for now");
  const hourly: Record<string, unknown[]> = Object.fromEntries(["time", ...KEYS].map((k) => [k, []])), daily: Record<string, unknown[]> = {}, put = (k: string, v: unknown) => void (daily[k] ??= []).push(v ?? null);
  for (let i = -past; i < next; i++) {
    const d = nextDay(today, i), x = dayOf(all, d, zone, lat, lng, i >= 0), line = kept.days?.[d], told = i < 0 && line && x.known < 24 ? line : null; // only its line is left
    const whole = i >= 0 ? x.known > 0 : x.known >= 18, sum = (at: number, v: number) => (told ? told[at] : whole ? v : null); // a past day we know half of would look drier than it was
    put("time", d);
    put("weather_code", x.code);
    put("temperature_2m_max", x.high);
    put("temperature_2m_min", x.low);
    put("precipitation_sum", sum(0, round(x.wet)));
    put("snowfall_sum", sum(1, round(x.snow)));
    put("sunshine_duration", sum(2, x.sun));
    put("daylight_duration", sum(3, x.light));
    put("precipitation_probability_max", x.chance);
    put("wind_speed_10m_max", x.wind);
    put("wind_gusts_10m_max", x.gust);
    put("uv_index_max", x.uv);
    put("sunrise", x.rise || `${d}T00:00`);
    put("sunset", x.set || `${d}T${x.light > 0 ? "23:59" : "00:00"}`);
    if (past <= 2) x.hours.forEach((h, n) => { // the chat wants the hours too
      const v = h && values(h);
      hourly.time.push(`${d}T${two(n)}:00`);
      KEYS.forEach((k, j) => hourly[k].push(v ? v[j] : null));
    });
  }
  const v = values(is);
  return { timezone: /^-?\d+$/.test(zone) ? "UTC" : zone, utc_offset_seconds: ahead(zone, now) / 1000, current: { ...Object.fromEntries(KEYS.map((k, i) => [k, v[i]])), time: wall(zone, now), gusts_guessed: !is.told }, hourly, daily };
}

const FROM = "https://api.met.no/weatherapi/locationforecast/2.0/complete?";
/** Norway asks apps not to fetch while nobody is using them, and not before the last forecast has run out. In the app `patience` is 0. The
 *  widget waits longer: an iPhone wakes it for people who look at it, but doesn't say whether anyone is, so in between it moves through
 *  the hours it already has. `zoneAt` is the clock of the nearest town. */
export const skyFrom = (get: Fetch, files: Files, zoneAt: (lat: number, lng: number) => string, patience = 0): Sky => async (lat, lng, past, next, when) => {
  if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) throw new Error("nowhere");
  // Two decimals is about a kilometre. Neighbours share an answer, and nobody's street is in it.
  const now = when.getTime(), at = `lat=${lat.toFixed(2)}&lon=${lng.toFixed(2)}`, name = at.replace(/[^0-9.-]+/g, "_");
  let old: Kept | null = null;
  try { old = JSON.parse(files.load(name) ?? "null"); } catch { /* half a file is no file */ }
  const zone = old?.zone ?? zoneAt(lat, lng), good = !!old && covers(old, now), say = (k: Kept) => forecast(k, now, past, next, lat, lng, zone);
  if (good && (now < (old!.next ?? 0) || now < (old!.got ?? 0) + patience)) return say(old!);
  try {
    const page = await get(FROM + at, good ? old!.changed ?? "" : ""), fresh = page.text === null ? old : merge(old, JSON.parse(page.text), now, lat, lng, zone);
    if (!fresh) throw new Error("nothing there");
    const kept: Kept = { ...fresh, zone, got: now, next: Math.max(page.next || 0, now + HOUR), changed: page.text === null ? old?.changed : page.changed };
    files.save(name, JSON.stringify(kept));
    return say(kept);
  } catch (e) {
    if (good) return say(old!); // an older forecast for now is still a forecast for now
    throw e;
  }
};
