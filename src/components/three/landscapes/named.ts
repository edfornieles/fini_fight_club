/** The cities people know, by where they are. Small, so that a page can ask before it loads any painting. */
import type { Spot } from "../../../lib/dayparts";
import type { LandName } from "./scenes";

/** Cities with a painting of their own, and how many kilometres around them count as there. */
const NAMED: [LandName, lat: number, lng: number, km: number][] = [
  ["london", 51.5, -0.12, 28], ["new-york", 40.72, -73.95, 30], ["shanghai", 31.22, 121.46, 45], ["berlin", 52.52, 13.4, 26], ["los-angeles", 34.05, -118.3, 55], ["paris", 48.86, 2.35, 25],
];
export const km = (a: number, b: number, c: number, d: number) => Math.hypot(a - c, (((b - d + 540) % 360) - 180) * Math.cos((a * Math.PI) / 180)) * 111.2;

export const cityAt = (town: Spot): LandName | null => NAMED.find(([, lat, lng, r]) => km(town.lat, town.lng, lat, lng) < r)?.[0] ?? null;
/** Streets, not fields. */
export const isCity = (land?: LandName | null) => !!land && land !== "seaside" && land !== "mountains";
