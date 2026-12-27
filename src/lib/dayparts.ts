/** The seven kinds of light in a day, told by where the sun really is over a place. No clock tables and nothing to look up:
 *  the sun's height is worked out from the time and the place, to well within a minute or two. */
import { type DayPhase, PHASE_LIGHT } from "./daylight";

/** In the order they happen. The three the website has keep their names, so either can be used where a phase is asked for. */
export const DAY_PARTS = ["first", "morning", "day", "golden", "dusk", "evening", "night"] as const;
export type DayPart = (typeof DAY_PARTS)[number];
export type Spot = { lat: number; lng: number };

const RAD = Math.PI / 180;
/** The sun's height in degrees, and the hour by the sun itself (12 is when it is highest). */
export function sunAt(when: Date, { lat, lng }: Spot) {
  const days = when.getTime() / 86_400_000 - 10957.5, mean = (357.529 + 0.98560028 * days) * RAD; // days since noon on 1 January 2000
  const along = (280.459 + 0.98564736 * days + 1.915 * Math.sin(mean) + 0.02 * Math.sin(2 * mean)) * RAD, tilt = 23.439 * RAD;
  const up = Math.asin(Math.sin(tilt) * Math.sin(along)), across = Math.atan2(Math.cos(tilt) * Math.sin(along), Math.cos(along)) / RAD;
  const turn = (((280.46061837 + 360.98564736629 * days + lng - across) % 360) + 540) % 360 - 180; // 0 at its highest, below 0 before
  const height = Math.asin(Math.sin(lat * RAD) * Math.sin(up) + Math.cos(lat * RAD) * Math.cos(up) * Math.cos(turn * RAD)) / RAD;
  return { height, hour: 12 + turn / 15 };
}

export function partAt(when: Date, spot: Spot): DayPart {
  const { height, hour } = sunAt(when, spot), rising = hour < 12;
  if (height < -7) return !rising && hour < 22 ? "evening" : "night";
  if (rising) return height < 3 ? "first" : hour < 11 ? "morning" : "day";
  return height < -0.8 ? "dusk" : height < 6 ? "golden" : "day";
}

/** Roughly where a clock is, when nobody has named a town: the zone's own part of the world, never the person's place. */
export function guessSpot(when = new Date(), zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ""): Spot {
  const january = new Date(when.getFullYear(), 0, 1).getTimezoneOffset(), july = new Date(when.getFullYear(), 6, 1).getTimezoneOffset();
  const south = /Sao_Paulo|Argentina|Buenos|Santiago|Montevideo|Asuncion|La_Paz|Lima|Johannesburg|Harare|Maputo|Auckland/.test(zone);
  const lat = south ? -30 : ({ Europe: 50, America: 39, Asia: 30, Africa: 8, Australia: -33, Pacific: -15, Indian: -12, Atlantic: 45 } as Record<string, number>)[zone.split("/")[0]] ?? 45;
  return { lat, lng: -Math.max(january, july) / 4 }; // clocks in winter follow the sun
}

/** How much of each of the website's three palettes is in a part of the day. */
const RECIPE: Record<DayPart, [day: number, dusk: number, night: number]> = {
  first: [0.12, 0.6, 0.28], morning: [0.8, 0.2, 0], day: [1, 0, 0], golden: [0.42, 0.58, 0], dusk: [0, 0.82, 0.18], evening: [0, 0.26, 0.74], night: [0, 0, 1],
};
const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** Mixes a table of three into any of the seven, colours and numbers alike, so a weather needs painting only three times. */
export function blend<T extends object>(table: Record<DayPhase, T>, part: DayPart): T {
  if (part === "day" || part === "night") return table[part];
  const k = RECIPE[part], of = [table.day, table.dusk, table.night];
  const mix = (v: unknown[]): unknown =>
    typeof v[0] === "string" ? "#" + [0, 1, 2].map((i) => Math.round(v.reduce<number>((s, c, j) => s + hex(c as string)[i] * k[j], 0)).toString(16).padStart(2, "0")).join("")
      : typeof v[0] === "number" ? v.reduce<number>((s, n, j) => s + (n as number) * k[j], 0)
        : Array.isArray(v[0]) ? v[0].map((_, i) => mix(v.map((a) => (a as unknown[])[i])))
          : v[0];
  return Object.fromEntries(Object.keys(table.day).map((key) => [key, mix(of.map((t) => t[key as keyof T]))])) as T;
}

export const isDark = (part: DayPart) => part === "night" || part === "evening";
export const partLight = (part: DayPart) => blend(PHASE_LIGHT, part);
