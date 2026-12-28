/**
 * The sky over a place: now, and for about nine days ahead. Our own server asks MET Norway (api/weather.js) and answers in the
 * shape of `Sent`, so another service would be swapped in there, and nothing here would change.
 */
import { weatherKind, type WeatherKind } from "./weather";

export interface Hour {
  /** The place's own clock: "2026-12-28T17". */
  at: string;
  tempC: number; feelsC: number;
  /** Of the longer step it belongs to, where there is one. */
  hiC?: number; loC?: number;
  sky: WeatherKind; sleet: boolean;
  /** Of rain or snow, out of 100. Null where the service gives none. */
  chance: number | null;
  mm: number; windKmh: number;
  /** Null where the service only gives the wind. */
  gustKmh: number | null;
  uv: number;
}
export interface Forecast {
  /** How far the place's clock is from UTC. */
  offsetMinutes: number;
  hours: Hour[];
  /** By date. Times are the place's own: "08:06". */
  sun: Record<string, { rise: string; set: string }>;
}
type SentHour = { at: string; temp: number; feels: number; hi?: number; lo?: number; code: number; sleet?: boolean; day: boolean; chance: number | null; mm: number; wind: number; gust: number | null; uv: number };
export type Sent = { offset: number; hours: SentHour[]; sun: Forecast["sun"] };

export function readSent(s: Sent): Forecast {
  if (!s?.hours?.length) throw new Error("no forecast");
  return {
    offsetMinutes: s.offset, sun: s.sun ?? {},
    hours: s.hours.map((h) => ({
      at: h.at, tempC: h.temp, feelsC: h.feels, hiC: h.hi, loC: h.lo, sleet: !!h.sleet, chance: h.chance, mm: h.mm, windKmh: h.wind, gustKmh: h.gust, uv: h.uv,
      sky: weatherKind({ code: h.code, tempC: h.temp, isDay: h.day, windKmh: h.wind, gustKmh: h.gust ?? h.wind * 1.4 }),
    })),
  };
}

type Spot = { lat: number; lng: number };
/** Two decimals is about a kilometre: near enough for weather, and nobody's street. */
const near = ({ lat, lng }: Spot) => `${lat.toFixed(2)},${lng.toFixed(2)}`;
async function ask(query: string): Promise<any> {
  const r = await fetch(`/api/weather?${query}`, { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

const kept = new Map<string, { until: number; f: Promise<Forecast> }>();
/** Fails when it can't be reached. Asked at most once every twenty minutes for a place. */
export function forecastFor(spot: Spot): Promise<Forecast> {
  const key = near(spot), old = kept.get(key);
  if (old && old.until > Date.now()) return old.f;
  const f = ask(`at=${key}`).then(readSent);
  kept.set(key, { until: Date.now() + 20 * 60_000, f });
  f.catch(() => kept.delete(key));
  return f;
}
/** Null when it can't be had in time. A chat shouldn't wait long for the weather. */
export const forecastAt = (spot: Spot, wait = 3500): Promise<Forecast | null> =>
  Promise.race([forecastFor(spot).catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), wait))]);

/** Towns with that name, the likeliest first. `at` is "51.507,-0.128". */
export const findTowns = async (q: string): Promise<{ name: string; where: string; at: string }[]> => (await ask(`q=${encodeURIComponent(q.trim())}`)).found ?? [];

/** The clock over there, as "2026-12-28T17:20". */
export const clockAt = (f: Forecast, now = Date.now()) => new Date(now + f.offsetMinutes * 60_000).toISOString().slice(0, 16);
/** This hour. Undefined when the forecast is too old to say. */
export const hourNow = (f: Forecast, now = Date.now()) => f.hours.find((h) => h.at === clockAt(f, now).slice(0, 13));
/** One word for a day: what fell, if it fell for three hours or more, and otherwise what the sky mostly did by day. */
export function dayKind(f: Forecast, date: string): WeatherKind | null {
  const day = f.hours.filter((h) => h.at >= `${date}T07` && h.at < `${date}T22`).map((h) => h.sky);
  if (!day.length) return null;
  const falls = day.filter((k) => WET.includes(k)), k = most(falls.length >= 3 ? falls : day.filter((k) => !WET.includes(k)).length ? day.filter((k) => !WET.includes(k)) : day);
  return k === "clear-night" ? "clear" : k;
}

/* ------------------------------------------------------------------ In words */
const DAY = 86_400_000, AHEAD = 10;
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

/** "2pm to 7pm", from which of these hours it is so. */
function whenIn(hours: Hour[], so: (h: Hour) => boolean): string {
  const runs: number[][] = [];
  hours.forEach((h, i) => { if (so(h)) { const run = runs[runs.length - 1]; if (run?.[1] === i - 1) run[1] = i; else runs.push([i, i]); } });
  const end = (i: number) => (hours[i + 1] ? hourOf(hours[i + 1]) : hourOf(hours[i]) + 1);
  return runs.length > 3 ? "on and off" : runs.map(([i, j]) => (j - i + 1 >= hours.length * 0.9 ? "all through" : `${clock(hourOf(hours[i]))} to ${clock(end(j))}`)).join(" and ");
}
const chanceIn = (hours: Hour[]) => (hours.some((h) => h.chance != null) ? Math.max(...hours.map((h) => h.chance ?? 0)) : null);

/** "rain likely 2pm to 7pm", or how unlikely it is. */
function falling(hours: Hour[]): string {
  const top = chanceIn(hours), sky = hours.map((h) => h.sky), mm = hours.reduce((n, h) => n + h.mm, 0);
  const what = sky.some((k) => SNOWY.includes(k)) ? (sky.some((k) => WET.includes(k) && !SNOWY.includes(k)) ? "rain or snow" : "snow") : sky.includes("ice") ? "freezing rain" : hours.some((h) => h.sleet) ? "sleet" : "rain";
  const thunder = sky.some((k) => THUNDER.includes(k)) ? ", thunder possible" : "";
  if (!hours.some(wet)) return `${top != null && top >= 20 ? `probably dry, a small chance of ${what}` : "dry"}${thunder}`;
  const sure = top == null || (top >= 60 && top < 85) ? `${what} likely` : top >= 85 ? `${what} almost certain` : `${what} possible, not certain,`;
  return `${sure} ${whenIn(hours, wet)}${mm >= 10 ? ", a lot of it" : mm < 1 ? ", only a little" : ""}${thunder}`;
}

/** What it is like to stand in it, and what to put on. */
const COLD: [number, string][] = [[-6, "bitterly cold, for the warmest coat, a hat and gloves"], [1, "very cold, for a warm coat and gloves"], [7, "cold, for a proper coat"], [13, "cool, for a jacket"], [19, "mild, for a jumper"], [26, "warm, for a T-shirt"], [32, "hot, for shade and water"]];
const wearing = (feels: number) => COLD.find(([most]) => feels <= most)?.[1] ?? "dangerously hot, for staying cool indoors";
const gusty = (h: Hour) => (h.gustKmh == null ? h.windKmh >= 25 : h.gustKmh >= 40);

/** In words, because a Finiboo that is given numbers reads them out. The numbers are in a line of their own. */
function stretch(hours: Hour[]): string {
  const dry = hours.map((h) => h.sky).filter((k) => !WET.includes(k)), feels = hours.map((h) => h.feelsC).sort((a, b) => a - b), mid = feels[Math.floor(feels.length / 2)];
  const wild = hours.some((h) => (h.gustKmh ?? 0) >= 75 || h.windKmh >= 55), strong = hours.some((h) => (h.gustKmh ?? 0) >= 60 || h.windKmh >= 40);
  return [
    wearing(mid),
    dry.length ? `mostly ${DRY_WORDS[most(dry)]}${hours.some(wet) ? " when dry" : ""}` : "",
    falling(hours),
    hours.some(gusty) ? `${wild ? "dangerous wind" : strong ? "very windy" : "blowy"} ${whenIn(hours, gusty)}` : "",
    hours.some((h) => h.uv >= 3) ? "sun strong enough to burn" : "",
  ].filter(Boolean).join("; ");
}
function numbers(hours: Hour[]): string {
  const lo = deg(Math.min(...hours.map((h) => h.loC ?? h.tempC))), hi = deg(Math.max(...hours.map((h) => h.hiC ?? h.tempC))), top = chanceIn(hours), gust = Math.max(...hours.map((h) => h.gustKmh ?? 0)), uv = Math.max(...hours.map((h) => h.uv));
  return [lo === hi ? lo : `${lo} to ${hi}`, `feels as low as ${deg(Math.min(...hours.map((h) => h.feelsC)))}`, top == null ? "" : `wet ${top}%`, gust ? `gusts ${Math.round(gust)} km/h` : `wind ${Math.round(Math.max(...hours.map((h) => h.windKmh)))} km/h`, uv >= 3 ? `UV ${Math.round(uv)}` : ""].filter(Boolean).join(", ");
}

/** What the Finiboo is told: the rest of today, tonight, tomorrow in parts, then a line for each day. */
export function forecastLines(f: Forecast, place: string, now = Date.now()): string[] {
  const there = clockAt(f, now), today = there.slice(0, 10), hour = Number(there.slice(11, 13));
  const between = (from: string, to: string) => f.hours.filter((h) => h.at >= from && h.at < to);
  const lines: string[] = [], counts: string[] = [];
  /** `short` is its name among the numbers. */
  const add = (name: string, hours: Hour[], end = "", short = "") => {
    if (!hours.length) return;
    lines.push(`${name}: ${stretch(hours)}${end}`);
    if (short) counts.push(`${short} ${numbers(hours)}`);
  };
  const sun = (d: string) => (f.sun[d] ? `. Sunrise ${f.sun[d].rise}, sunset ${f.sun[d].set}` : "");
  const tomorrow = plus(today, 1), at = there.slice(0, 13);
  const left = between(at, `${tomorrow}T00`);
  if (!left.length) return []; // an old one, or a clock that is wrong: better none than the wrong day
  lines.push(`In ${place} it's ${clock(hour)} on ${say(today, { weekday: "long", day: "numeric", month: "long" })}.`);
  if (hour < 5) add("The rest of this night, until 6am", between(at, `${today}T06`));
  add(`Today, from now to midnight`, left, sun(today), "today");
  add(`Tonight, ${hour >= 18 ? "from now" : "6pm"} to 6am`, between(hour >= 18 ? at : `${today}T18`, `${tomorrow}T06`), "", "tonight");
  add(`Tomorrow, ${say(tomorrow, { weekday: "long", day: "numeric", month: "long" })}`, between(`${tomorrow}T06`, `${plus(today, 2)}T00`), sun(tomorrow), "tomorrow");
  for (const [part, a, b] of [["morning", "06", "12"], ["afternoon", "12", "18"], ["evening", "18", "24"]]) add(`Tomorrow ${part}`, between(`${tomorrow}T${a}`, `${tomorrow}T${b}`));
  // Services already part ways about four days out.
  for (let n = 2; n < AHEAD; n++) {
    const d = plus(today, n), hours = between(`${d}T06`, `${plus(d, 1)}T00`), wd = new Date(noon(d)).getUTCDay();
    if (hours.length < 2 || hourOf(hours[hours.length - 1]) < 15) continue; // half a day would mislead
    add(`${say(d, { weekday: "long", day: "numeric", month: "long" })}${wd === 0 || wd === 6 ? " (weekend)" : ""}${n > 6 ? ", only a rough guess" : n > 3 ? ", may still change" : ""}`, hours, "", say(d, { weekday: "long", day: "numeric" }));
  }
  lines.push(`NUMBERS, only for when they ask for a number: ${counts.join("; ")}`);
  const next = f.hours.filter((h) => h.at >= at).slice(0, 24);
  lines.push(`NUMBERS hour by hour from now: ${next.map((h) => `${clock(hourOf(h))} ${deg(h.tempC)}${h.chance == null ? (h.mm >= 0.2 ? " wet" : "") : ` ${h.chance}% wet`}`).join(", ")}`);
  return lines;
}
