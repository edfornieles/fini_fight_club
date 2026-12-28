/** Which painted place a town looks most like. Worked out on the phone; the town goes nowhere.
 *  This is for the owner's own screen only: never show it to another player, because it says something about where they live. */
import type { Spot } from "../../../lib/dayparts";
import { BIG, SEASIDE } from "./atlas";
import { type LandName, SHOWN } from "./scenes";

/** Cities with a painting of their own, and how many kilometres around them count as there. */
const NAMED: [LandName, lat: number, lng: number, km: number][] = [
  ["london", 51.5, -0.12, 28], ["new-york", 40.72, -73.95, 30], ["shanghai", 31.22, 121.46, 45], ["berlin", 52.52, 13.4, 26], ["los-angeles", 34.05, -118.3, 55], ["paris", 48.86, 2.35, 25],
];
/** Mountain country, as rough lines along the ranges with a width either side: lat, lng, lat, lng, km. */
const RANGES = [
  [44.2, 7, 45.9, 7.2, 55], [45.9, 7.2, 46.6, 9.6, 65], [46.6, 9.6, 47.2, 12.8, 75], [47.1, 12.8, 47.3, 15, 50], [46.2, 11.2, 46.4, 13.6, 45], // Alps
  [43, -1, 42.5, 2, 35], [43.1, -6.5, 43.1, -4, 28], [37.05, -3.4, 37.1, -2.8, 22], [45.3, 2.8, 44.6, 3.6, 35], // Pyrenees, Picos, Sierra Nevada, Massif Central
  [49.2, 19.4, 49.2, 20.6, 35], [47.5, 25, 45.5, 25, 45], [45.4, 25.5, 45.3, 22.8, 35], [42.1, 23.4, 41.7, 24.6, 40], [43.2, 18.8, 42.4, 20.2, 45], [42.4, 13.5, 41.8, 14, 28], // Tatras, Carpathians, Rila, Dinarides, Apennines
  [56.7, -5.2, 57.5, -4.4, 45], [54.5, -3.2, 54.5, -3, 18], [53.05, -4, 53.05, -3.9, 16], [60.5, 7, 62.5, 8.5, 80], [67.8, 18.5, 68.4, 19, 60], // Highlands, Lakes, Snowdonia, Norway
  [43, 41.5, 42.4, 45.5, 55], [36.2, 51.5, 35.9, 52.5, 35], [40.8, 40.8, 40.9, 41.6, 35], // Caucasus, Alborz, Pontic
  [35.4, 74.5, 34.2, 77.6, 130], [32.2, 77, 30.4, 79.4, 75], [28.4, 83.8, 27.8, 86.8, 65], [27.4, 88.4, 27.5, 91, 55], [30, 91, 28, 97, 130], [29, 100, 31.5, 102.5, 130], [42.8, 74.8, 42.6, 78.5, 60], // Himalaya, Tibet, Tian Shan
  [36.4, 137.7, 35.5, 138.6, 48], [37.8, 128.5, 38.1, 128.4, 25], // Japanese Alps, Seoraksan
  [53, -118, 51, -115.6, 70], [51, -115.6, 47, -113, 90], [47, -112, 43.5, -110.6, 90], [40.6, -105.8, 37.2, -107, 95], [40.6, -111.6, 40.7, -111, 25], [50.1, -123, 50.6, -117, 45], [39.3, -120.1, 37.6, -119, 38], [35.6, -83.3, 36.2, -81.7, 32], [44.2, -71.5, 44.2, -71.2, 30], [44.2, -74, 44.1, -73.8, 28], // Rockies, Wasatch, BC, Sierra Nevada, Smokies, White Mountains, Adirondacks
  [6, -75.6, 4.6, -74.1, 40], [0.2, -78.4, -2.9, -79, 45], [-9.3, -77.6, -13.5, -72, 70], [-16.5, -68.1, -19.6, -65.8, 70], [-32.8, -69.4, -33.6, -70, 28], [-41.1, -71.4, -50.3, -72.4, 45], // Andes
  [31.2, -7.8, 32, -5, 45], [-29.2, 28.4, -29.6, 29.2, 60], [-45, 168.7, -43.6, 170.2, 45], // Atlas, Lesotho, Southern Alps
];
const km = (a: number, b: number, c: number, d: number) => Math.hypot(a - c, (((b - d + 540) % 360) - 180) * Math.cos((a * Math.PI) / 180)) * 111.2;
const inRange = ({ lat, lng }: Spot) => RANGES.some(([a, b, c, d, wide]) => {
  const k = Math.cos((lat * Math.PI) / 180), vx = (d - b) * k, vy = c - a, t = Math.min(1, Math.max(0, ((lng - b) * k * vx + (lat - a) * vy) / (vx * vx + vy * vy)));
  return km(lat, lng, a + (c - a) * t, b + (d - b) * t) < wide;
});

const SIGNS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+,-./:;<=>?@[]^_{|}~ ";
let shore: Set<number> | undefined, big: number[] | undefined;
function bySea({ lat, lng }: Spot) {
  if (!shore) {
    shore = new Set();
    let at = 0, gap = 0;
    for (const sign of SEASIDE) { const v = SIGNS.indexOf(sign); gap = gap * 45 + (v % 45); if (v < 45) { shore.add((at += gap)); gap = 0; } }
  }
  return shore.has(Math.floor((lat + 90) * 4) * 1440 + Math.floor((lng + 180) * 4));
}
const inBigCity = ({ lat, lng }: Spot) => { big ??= BIG.split(" ").map(Number); for (let i = 0; i < big.length; i += 2) if (km(lat, lng, big[i], big[i + 1]) < 16) return true; return false; };

export function landFor(town: Spot): LandName {
  for (const [name, lat, lng, r] of NAMED) if (km(town.lat, town.lng, lat, lng) < r) return name;
  return inRange(town) ? "mountains" : inBigCity(town) ? "big-city" : bySea(town) ? "seaside" : "old-town";
}
/** The same, but only if that place is ready to be seen. */
export const homeLand = (town: Spot | null, shown: readonly LandName[] = SHOWN): LandName | null => { const land = town && landFor(town); return land && shown.includes(land) ? land : null; };
