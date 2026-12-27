/** The time of year where a Finiboo lives, and the few days that are not like the others. */
import { guessSpot } from "../../../src/lib/dayparts";
import type { Link } from "./native";
import { townOf } from "./light";

export type Season = "spring" | "summer" | "autumn" | "winter";
export type Special = "" | "newyear" | "halloween" | "lights";
export type Year = { season: Season | null; special: Special };
export const NO_YEAR: Year = { season: null, special: "" };

/** Seasons turn on the first of March, June, September and December. Near the equator there are none of these. */
export function seasonAt(now: Date, lat: number): Season | null {
  if (Math.abs(lat) < 14) return null;
  return (["winter", "spring", "summer", "autumn"] as const)[Math.floor(((now.getMonth() + 1 + (lat < 0 ? 6 : 0)) % 12) / 3)];
}
export function specialAt(now: Date): Special {
  const m = now.getMonth() + 1, d = now.getDate(), h = now.getHours();
  if ((m === 12 && d === 31 && h >= 18) || (m === 1 && d === 1 && h < 3)) return "newyear";
  if (m === 10 && d >= 30) return "halloween";
  return (m === 12 && d >= 18) || (m === 1 && d <= 5) ? "lights" : "";
}
export const yearAt = (now: Date, link: Link | undefined, all: Record<string, Link>): Year => {
  let spot = townOf(link);
  for (const l of Object.values(all)) spot ??= townOf(l);
  return { season: seasonAt(now, (spot ?? guessSpot(now)).lat), special: specialAt(now) };
};
