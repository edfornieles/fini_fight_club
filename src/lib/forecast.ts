/**
 * The days ahead, for a Finiboo that is linked to a place's weather, written as plain lines it can answer from.
 * Only `openMeteo` knows whose numbers these are. To change the service, write another function that
 * returns a Forecast and name it in SOURCE. Everything below that line stays as it is.
 */
import { weatherKind, type WeatherKind } from "./weather";

/** One hour, or the start of a longer step where a service has no hours that far ahead. */
export interface Hour {
  /** The place's own clock: "2026-12-28T17". */
  at: string;
  tempC: number; feelsC: number; sky: WeatherKind;
  /** Out of 100. Null where the service gives none. */
  chance: number | null;
  mm: number; gustKmh: number; uv: number;
}
export interface Forecast {
  /** How far the place's clock is from UTC. */
  offsetMinutes: number;
  hours: Hour[];
  /** By date. Times are the place's own: "08:06". */
  sun: Record<string, { rise: string; set: string }>;
}
export type Source = (lat: number, lng: number, signal: AbortSignal) => Promise<Forecast>;

const AHEAD = 10;
const openMeteo: Source = async (lat, lng, signal) => {
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,uv_index,is_day&daily=sunrise,sunset&forecast_days=${AHEAD}&timezone=auto`, { signal });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return readOpenMeteo(await r.json());
};
export function readOpenMeteo(w: any): Forecast {
  const h = w?.hourly, hours: Hour[] = [];
  (h?.time ?? []).forEach((time: string, i: number) => {
    const tempC = h.temperature_2m?.[i], code = h.weather_code?.[i], gustKmh = h.wind_gusts_10m?.[i] ?? 0;
    if (tempC == null || code == null) return; // the last days can have holes
    hours.push({
      at: time.slice(0, 13), tempC, feelsC: h.apparent_temperature?.[i] ?? tempC, gustKmh, uv: h.uv_index?.[i] ?? 0,
      chance: h.precipitation_probability?.[i] ?? null, mm: h.precipitation?.[i] ?? 0,
      sky: weatherKind({ code, tempC, isDay: h.is_day?.[i] !== 0, windKmh: h.wind_speed_10m?.[i] ?? 0, gustKmh }),
    });
  });
  if (!hours.length) throw new Error("no forecast");
  const sun: Forecast["sun"] = {};
  (w.daily?.time ?? []).forEach((d: string, i: number) => {
    const rise = w.daily.sunrise?.[i], set = w.daily.sunset?.[i];
    if (rise && set) sun[d] = { rise: rise.slice(11, 16), set: set.slice(11, 16) };
  });
  return { offsetMinutes: (w.utc_offset_seconds ?? 0) / 60, hours, sun };
}

const SOURCE: Source = openMeteo;

const kept = new Map<string, { until: number; f: Promise<Forecast> }>();
/** Null when it can't be had in time. A chat shouldn't wait long for the weather. */
export async function forecastAt({ lat, lng }: { lat: number; lng: number }, wait = 3500): Promise<Forecast | null> {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`, old = kept.get(key);
  if (old && old.until > Date.now()) return old.f.catch(() => null);
  const stop = new AbortController(), bell = setTimeout(() => stop.abort(), wait);
  const f = SOURCE(+lat.toFixed(2), +lng.toFixed(2), stop.signal).finally(() => clearTimeout(bell));
  kept.set(key, { until: Date.now() + 20 * 60_000, f });
  return f.catch(() => { kept.delete(key); return null; });
}

/* ------------------------------------------------------------------ In words */
const DAY = 86_400_000;
const noon = (date: string) => Date.parse(`${date}T12:00Z`);
const plus = (date: string, n: number) => new Date(noon(date) + n * DAY).toISOString().slice(0, 10);
const say = (date: string, how: Intl.DateTimeFormatOptions) => new Date(noon(date)).toLocaleDateString("en-GB", { timeZone: "UTC", ...how });
const hourOf = (h: Hour) => Number(h.at.slice(11));
const clock = (h: number) => { const k = h % 24; return k === 0 ? "midnight" : k === 12 ? "midday" : `${k % 12}${k < 12 ? "am" : "pm"}`; };
const deg = (n: number) => `${Math.round(n) || 0}°C`;

const SNOWY: WeatherKind[] = ["snow", "heavy-snow"], THUNDER: WeatherKind[] = ["storm", "hail"];
const WET: WeatherKind[] = ["drizzle", "rain", "downpour", "ice", ...SNOWY, ...THUNDER];
const DRY_WORDS: Partial<Record<WeatherKind, string>> = { clear: "sunny", "clear-night": "clear", partly: "sun and cloud", grey: "cloudy", fog: "foggy", wind: "windy", hot: "hot", frost: "freezing" };
const wet = (h: Hour) => (h.chance == null ? h.mm >= 0.2 : h.chance >= 40);
const most = <T,>(a: T[]) => [...new Set(a)].sort((x, y) => a.filter((v) => v === y).length - a.filter((v) => v === x).length)[0];

/** "rain likely 2pm to 7pm (up to 80%)", or how unlikely it is. */
function falling(hours: Hour[]): string {
  const falls = hours.filter(wet), top = Math.max(0, ...hours.map((h) => h.chance ?? 0)), known = hours.some((h) => h.chance != null);
  const sky = hours.map((h) => h.sky), what = sky.some((k) => SNOWY.includes(k)) ? (sky.some((k) => WET.includes(k) && !SNOWY.includes(k)) ? "rain or snow" : "snow") : sky.includes("ice") ? "freezing rain" : "rain";
  const thunder = sky.some((k) => THUNDER.includes(k)) ? ", thunder possible" : "";
  if (!falls.length) return known ? `${what} unlikely (${top}% at most)${thunder}` : `no ${what} expected${thunder}`;
  const runs: Hour[][] = [];
  for (const h of falls) { const run = runs[runs.length - 1]; run && hours.indexOf(h) === hours.indexOf(run[run.length - 1]) + 1 ? run.push(h) : runs.push([h]); }
  const next = (h: Hour) => { const n = hours[hours.indexOf(h) + 1]; return n ? hourOf(n) : hourOf(h) + 1; };
  const when = runs.length > 3 ? "on and off" : runs.map((r) => (r.length === hours.length ? "all through" : `${clock(hourOf(r[0]))} to ${clock(next(r[r.length - 1]))}`)).join(" and ");
  const mm = hours.reduce((s, h) => s + h.mm, 0);
  return `${what} ${!known || top >= 60 ? "likely" : "possible"} ${when}${known ? ` (up to ${top}%)` : ""}${mm >= 10 ? ", a lot of it" : mm < 1 ? ", only a little" : ""}${thunder}`;
}

function stretch(hours: Hour[]): string {
  const temps = hours.map((h) => h.tempC), lo = Math.round(Math.min(...temps)), hi = Math.round(Math.max(...temps)), feels = Math.min(...hours.map((h) => h.feelsC)), gust = Math.max(...hours.map((h) => h.gustKmh)), uv = Math.max(...hours.map((h) => h.uv));
  const dry = hours.map((h) => h.sky).filter((k) => !WET.includes(k));
  return [
    dry.length ? `mostly ${DRY_WORDS[most(dry)]}${hours.some(wet) ? " when dry" : ""}` : "",
    lo === hi ? deg(lo) : `${lo || 0} to ${deg(hi)}`,
    Math.round(feels) <= lo - 2 ? `feels as cold as ${deg(feels)}` : "",
    falling(hours),
    gust >= 40 ? `gusts of ${Math.round(gust)} km/h${gust >= 75 ? ", dangerous" : ""}` : "",
    uv >= 3 ? `UV up to ${Math.round(uv)}` : "",
  ].filter(Boolean).join(", ");
}

/** What the Finiboo is told: the rest of today, tonight, tomorrow in parts, then a line for each day. */
export function forecastLines(f: Forecast, place: string, now = Date.now()): string[] {
  const there = new Date(now + f.offsetMinutes * 60_000).toISOString(), today = there.slice(0, 10), hour = Number(there.slice(11, 13));
  const between = (from: string, to: string) => f.hours.filter((h) => h.at >= from && h.at < to);
  const lines: string[] = [], add = (name: string, hours: Hour[], end = "") => { if (hours.length) lines.push(`${name}: ${stretch(hours)}${end}`); };
  const sun = (d: string) => (f.sun[d] ? `. Sunrise ${f.sun[d].rise}, sunset ${f.sun[d].set}` : "");
  const tomorrow = plus(today, 1), at = there.slice(0, 13);
  const left = between(at, `${tomorrow}T00`);
  if (!left.length) return []; // an old one, or a clock that is wrong: better none than the wrong day
  lines.push(`In ${place} it's ${clock(hour)} on ${say(today, { weekday: "long", day: "numeric", month: "long" })}.`);
  if (hour < 5) add("The rest of this night, until 6am", between(at, `${today}T06`));
  add(`Today, from now to midnight`, left, sun(today));
  add(`Tonight, ${hour >= 18 ? "from now" : "6pm"} to 6am`, between(hour >= 18 ? at : `${today}T18`, `${tomorrow}T06`));
  add(`Tomorrow, ${say(tomorrow, { weekday: "long", day: "numeric", month: "long" })}`, between(`${tomorrow}T06`, `${plus(today, 2)}T00`), sun(tomorrow));
  for (const [part, a, b] of [["morning", "06", "12"], ["afternoon", "12", "18"], ["evening", "18", "24"]]) add(`Tomorrow ${part}`, between(`${tomorrow}T${a}`, `${tomorrow}T${b}`));
  // Services already part ways about four days out.
  for (let n = 2; n < AHEAD; n++) {
    const d = plus(today, n), hours = between(`${d}T06`, `${plus(d, 1)}T00`), wd = new Date(noon(d)).getUTCDay();
    if (hours.length < 2 || hourOf(hours[hours.length - 1]) < 15) continue; // half a day would mislead
    add(`${say(d, { weekday: "long", day: "numeric", month: "long" })}${wd === 0 || wd === 6 ? " (weekend)" : ""}${n > 6 ? ", only a rough guess" : n > 3 ? ", may still change" : ""}`, hours);
  }
  const next = f.hours.filter((h) => h.at >= at).slice(0, 24);
  lines.push(`Hour by hour from now: ${next.map((h) => `${clock(hourOf(h))} ${deg(h.tempC)}${h.chance == null ? (h.mm >= 0.2 ? " wet" : "") : ` ${h.chance}% wet`}`).join(", ")}`);
  return lines;
}
