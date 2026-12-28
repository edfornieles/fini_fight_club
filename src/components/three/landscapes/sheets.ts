/** The list of canvases a place is made of, and how each is painted. Runs in the painter's worker, or on the page where there is none. */
import type { DayPart } from "../../../lib/dayparts";
import { type G, sheet } from "./brush";
import type { Area } from "./common";
import { Light } from "./light";
import { type LandName, SCENES } from "./scenes";

export type Order = { name: LandName; phase: DayPart; snow: boolean; k: number };
/** `flat` 0 up are the scene's flats, then whatever goes past; -1 is the ground, seen from above. */
export type Sheet = { flat: number; mover: boolean; a: Area; lift: number; dots: number };
export const keyOf = (o: Order) => `${o.name} ${o.phase} ${o.snow} ${o.k}`;

export function sheetsOf({ name, k }: Order): Sheet[] {
  const s = SCENES[name], out: Sheet[] = [];
  s.flats.forEach((f, flat) => { out.push({ flat, mover: false, a: f.area, lift: 0, dots: (f.dots ?? 28) * k }); if (f.fine) out.push({ flat, mover: false, a: f.fine, lift: 0.01, dots: (f.sharp ?? 84) * k }); });
  s.movers?.forEach((m, flat) => out.push({ flat, mover: true, a: m.flat.area, lift: 0, dots: (m.flat.dots ?? 60) * k }));
  return [...out, { flat: -1, mover: false, a: { x0: -22, x1: 22, y0: s.floor.back, y1: 9 }, lift: -0.02, dots: 40 }, { flat: -1, mover: false, a: { x0: -8, x1: 8, y0: -6, y1: 6 }, lift: -0.012, dots: 128 }];
}

export function paintSheet({ name, phase, snow }: Order, { flat, mover, a, dots }: Sheet) {
  const s = SCENES[name], l = new Light(phase, snow), c = sheet(Math.round((a.x1 - a.x0) * dots), Math.round((a.y1 - a.y0) * dots)), g = c.getContext("2d") as G;
  g.lineCap = g.lineJoin = "round";
  if (flat < 0) { g.setTransform(dots, 0, 0, dots, -a.x0 * dots, -a.y0 * dots); s.floor.paint(g, l, a.x0, a.x1, a.y0, a.y1); }
  else { g.setTransform(dots, 0, 0, -dots, -a.x0 * dots, a.y1 * dots); (mover ? s.movers![flat].flat : s.flats[flat]).paint(g, l); }
  return c;
}
