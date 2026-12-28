/** The forecast only looks ahead, so this browser remembers what the sky did on the days it looked. That is where a weather Finiboo's diary comes from. */
import { clockAt, dayKind, hourNow, type Forecast } from "./forecast";
import type { WeatherKind } from "./weather";

const KEY = "fini.sky.v1", WEEK = 7, PLACES = 12;
/** `early`: first looked at before midday, so its high is the day's own. */
type Kept = Record<string, { kind: WeatherKind; high: number; early: boolean }>;
export type PastDay = { date: string; kind: WeatherKind; /** Null when we only saw part of the day. */ high: number | null };

/** Adds today, and gives today and the days before it that we know of, newest first. */
export function rememberSky({ lat, lng }: { lat: number; lng: number }, f: Forecast, now = Date.now()): PastDay[] {
  const there = clockAt(f, now), today = there.slice(0, 10), place = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  let all: Record<string, Kept> = {};
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}"); if (v && typeof v === "object") all = v; } catch { /* starts again */ }
  const days: Kept = { ...all[place] }, was = days[today], since = new Date(Date.parse(today) - (WEEK - 1) * 864e5).toISOString().slice(0, 10);
  const high = Math.round(Math.max(was?.high ?? -99, ...f.hours.filter((h) => h.at.startsWith(today)).map((h) => h.tempC))) || 0;
  // From two in the afternoon too little of the day is left to change our mind about it.
  days[today] = { kind: (was && there.slice(11, 13) >= "14" ? was.kind : dayKind(f, today)) ?? was?.kind ?? hourNow(f, now)?.sky ?? "grey", high, early: was?.early ?? Number(there.slice(11, 13)) < 12 };
  for (const d of Object.keys(days)) if (d < since || d > today) delete days[d];
  delete all[place]; // so that the last one looked at is the last in the list
  all[place] = days;
  for (const p of Object.keys(all).slice(0, -PLACES)) delete all[p];
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private window */ }
  return Object.keys(days).sort().reverse().map((date) => ({ date, kind: days[date].kind, high: days[date].early ? days[date].high : null }));
}
