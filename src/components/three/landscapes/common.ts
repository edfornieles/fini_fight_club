/** What every landscape shares: its sky, the greens that grow in it, and what is underfoot. */
import { createRng } from "../../../game/rng";
import { box, clamp, cloud, dot, fade, fbm, type G, glow, noise, sky, wisps } from "./brush";
import { css, type Light, mix, rgb } from "./light";

export type Area = { x0: number; x1: number; y0: number; y1: number };
export type Flat = { z: number; area: Area; fine?: Area; dots?: number; sharp?: number; paint: (g: G, l: Light) => void };
export type Scene = {
  flats: Flat[];
  /** The ground, seen from above, in metres: x across and z towards you. */
  floor: { back: number; paint: (g: G, l: Light, x0: number, x1: number, z0: number, z1: number) => void };
  /** Blades of grass, if any grow here. */
  grass?: { colours: [string, string, string]; flowers: string[]; tall: number };
  /** Whatever goes past: a train, a boat. It takes `secs` from one side to the other, then comes round again after `wait`. `at` is how far along it is when you arrive. */
  movers?: { flat: Flat; from: number; to: number; secs: number; wait?: number; at: number; bob?: number }[];
  /** Small things that move. */
  smoke?: [number, number, number][]; glints?: { z: number; y0: number; y1: number; x0: number; x1: number }; birds?: { y: number; z: number };
  /** Where lamplight falls from, onto whoever is standing here. */
  lamps?: [number, number, number][];
};

export const SKY: Area = { x0: -68, x1: 68, y0: -6, y1: 27 }, SKY_FINE: Area = { x0: -17, x1: 17, y0: 0, y1: 18 };
export const FAR: Area = { x0: -37, x1: 37, y0: -5.5, y1: 14 };
export const FAR_FINE: Area = { x0: -11.5, x1: 11.5, y0: -3.5, y1: 12 };
export const heaven = (clouds: [x: number, y: number, w: number, seed: number, high?: number, clear?: number][], thin = 7): Flat => ({
  z: -32, area: SKY, fine: SKY_FINE, dots: 14, sharp: 56,
  paint: (g, l) => {
    sky(g, l, SKY.x0, SKY.x1, 25, 1.9);
    wisps(g, l, -60, 60, 9, 19, thin * 4, 3);
    for (const c of clouds) cloud(g, l, ...c);
    box(g, SKY.x0, -6, 136, 11, fade(g, 5, 1.6, css(rgb(l.mix.haze), 0), css(rgb(l.mix.haze), 0.6)));
  },
});
export const GREEN: [string, string, string, string] = ["#3a7a52", "#5a9e50", "#8fc454", "#cbe57a"];
export const FIR: [string, string, string] = ["#2c5f55", "#3f7f5c", "#7db069"];

/* ------------------------------------------------------------------ what is underfoot */
/** One colour rule for soil and blades, so the grass melts into the ground. */
export function turfAt(x: number, z: number, [deep, fresh, sun]: string[]) {
  const n = noise(x * 0.42 + 9, z * 0.6 + 4) * 0.65 + noise(x * 1.3, z * 1.9) * 0.35, d = Math.hypot(x / 6.1, (z - 0.2) / 3.7) + (n - 0.5) * 0.28;
  return mix(mix(rgb(deep), rgb(fresh), clamp(n * 1.7 - 0.3)), rgb(sun), clamp((1.08 - d) * 3.2) * 0.8);
}
export function turf(g: G, l: Light, x0: number, x1: number, z0: number, z1: number, colours: string[], dust: string) {
  const step = 0.16;
  for (let x = x0; x < x1; x += step) for (let z = z0; z < z1; z += step) box(g, x, z, step * 1.3, step * 1.3, css(l.grass(turfAt(x, z, colours), l.open - 0.04 + noise(x * 0.7, z * 0.9 + 30) * 0.2)));
  const rng = createRng(14);
  for (let i = 0; i < 2600; i++) { const x = rng.range(-8, 8), z = rng.range(-5, 5), d = Math.hypot(x / 6.1, z / 3.7); if (d < 1.05) dot(g, x, z, rng.range(0.05, 0.22), css(l.grass(rgb(rng.chance(0.5) ? dust : colours[1]), l.open + rng.range(-0.1, 0.15)), l.starry ? 0.16 : 0.3), rng.range(0.015, 0.05), rng.range(-0.3, 0.3)); }
  dapple(g, l, [[-5.4, 3.4, 3], [5.8, 3.8, 3], [-7.4, -2.4, 3], [7.6, -2, 3]], "#3f7a58");
}
/** The shadow of leaves somewhere overhead. */
export function dapple(g: G, l: Light, spots: [number, number, number][], colour: string) {
  const rng = createRng(52);
  for (const [x, z, r] of spots) for (let i = 0; i < 150; i++) { const a = rng.range(0, 6.283), d = Math.sqrt(rng.next()) * r; dot(g, x + Math.cos(a) * d * 1.3, z + Math.sin(a) * d * 0.6, rng.range(0.12, 0.42), l.of(colour, 0.1, 0, 0.16 * (1.2 - d / r)), rng.range(0.06, 0.2), rng.range(-0.5, 0.5)); }
}
export function cobbles(g: G, l: Light, x0: number, x1: number, z0: number, z1: number) {
  box(g, x0, z0, x1 - x0, z1 - z0, l.of("#b39a8c", 0.55));
  const rng = createRng(33), size = 0.21;
  for (let j = 0, z = -24; z < 9; z += size * 0.8, j++) for (let i = 0; i < 216; i++) {
    const x = -22.5 + (i + (j % 2) * 0.5) * size + rng.range(-0.02, 0.02), n = fbm(x * 0.5 + 20, z * 0.5 + 20, 3), c = mix(rgb(rng.pick(["#d9c0ac", "#cdb4a8", "#e6d2ba", "#c4aeb0"])), rgb("#efdcc0"), n), k = 0.55 + n * 0.45 + rng.range(-0.08, 0.1), a = size * rng.range(0.41, 0.49), b = size * rng.range(0.32, 0.38);
    if (x < x0 - 1 || x > x1 + 1 || z < z0 - 1 || z > z1 + 1) { rng.next(); continue; }
    dot(g, x, z, a, l.of(c, k - 0.2), b); dot(g, x + 0.012 * l.from, z - 0.012, a * 0.86, l.of(c, k), b * 0.82); dot(g, x + 0.04 * l.from, z - 0.035, a * 0.42, l.of(c, k + 0.18, 0, 0.6), b * 0.3);
    if (rng.next() > 0.986) dot(g, x + size * 0.5, z, 0.05, l.of("#8fb85c", 0.8), 0.035);
  }
  // Shade at the foot of the houses, and leaf shadow stirring in from the trees.
  g.fillStyle = (() => { const f = g.createLinearGradient(0, -13, 0, -9.6); f.addColorStop(0, l.of("#8f7a90", 0.12, 0, 0.55)); f.addColorStop(1, l.of("#8f7a90", 0.12, 0, 0)); return f; })(); g.fillRect(x0, -13, x1 - x0, 3.4);
  dapple(g, l, [[-5.6, -4.6, 3.2], [8.4, -4.4, 3.4], [-11.4, -4.2, 3.2], [6.4, 4.4, 3], [-7, 4.8, 3.2]], "#6f5f88");
  if (l.mix.lamp) for (const [x, z] of [[-2.3, -11.5], [2.3, -11.5], [-3.6, -11], [3.6, -11]]) glow(g, x, z, 5.4, "#ffb45c", 0.32 * l.mix.lamp);
}
export function deck(g: G, l: Light, x0: number, x1: number, z0: number, z1: number) {
  box(g, x0, z0, x1 - x0, z1 - z0, l.of("#a87860", 0.45));
  const rng = createRng(37), wide = 0.42;
  for (let z = -9; z < 9; z += wide) for (let x = -20 - rng.next() * 3; x < 20; ) {
    const long = rng.range(2.4, 4.4), c = rng.pick(["#dcae84", "#d3a27a", "#e6bd92", "#cf9c78"]), k = rng.range(0.7, 0.95);
    box(g, x, z, long - 0.02, wide - 0.028, l.of(c, k)); box(g, x, z, long - 0.02, 0.03, l.of("#fbe0b4", k + 0.15));
    for (let i = 0; i < 9; i++) dot(g, x + rng.next() * long, z + 0.05 + rng.next() * (wide - 0.1), rng.range(0.2, 0.6), l.of(rng.chance(0.5) ? "#a87858" : "#f3d0a2", k, 0, 0.26), rng.range(0.005, 0.016), rng.range(-0.02, 0.02));
    for (const e of [0.06, long - 0.1]) for (const q of [0.1, wide - 0.1]) dot(g, x + e, z + q, 0.014, l.of("#7a5344", 0.4));
    x += long;
  }
  dapple(g, l, [[-5.2, -3.6, 2.8], [5.4, -3.4, 3], [6.6, 3.6, 3], [-6.4, 3.8, 3]], "#7a4f58");
  // A round rug, where whoever lives here likes to stand.
  const tone = ["#c98a78", "#eed9b8", "#d9a088", "#eed9b8", "#a9b59a", "#f3e4c8"];
  tone.forEach((c, i) => dot(g, 0, 0.1, 1.5 - i * 0.21 - (i === 5 ? 0.08 : 0), l.of(c, 0.88), 1.36 - i * 0.19 - (i === 5 ? 0.07 : 0)));
  for (let i = 0; i < 700; i++) { const a = rng.range(0, 6.283), r = Math.sqrt(rng.next()); dot(g, Math.cos(a) * r * 1.47, 0.1 + Math.sin(a) * r * 1.33, 0.05, l.of(rng.chance(0.5) ? "#ffffff" : "#6b4a50", 0.9, 0, 0.12), 0.012, a + 1.57); }
  for (let i = 0; i < 90; i++) { const a = (i / 90) * 6.283; g.strokeStyle = l.of("#f6e3c4", 0.85); g.lineWidth = 0.025; g.beginPath(); g.moveTo(Math.cos(a) * 1.48, 0.1 + Math.sin(a) * 1.34); g.lineTo(Math.cos(a) * 1.58, 0.1 + Math.sin(a) * 1.44); g.stroke(); }
  if (l.mix.lamp) for (const x of [-7, -2, 2.4, 7]) glow(g, x, -4.8, 4.6, "#ffb45c", 0.26 * l.mix.lamp);
}

/** Square-cut paving: broad for an embankment, small and warm for a terrace. `lamps` are where light pools on it. */
export const paving = (colours: string[], w: number, d: number, lamps: [number, number][], shade: [number, number, number][] = [[-5.4, -3.8, 3], [6, -3.6, 3], [6.4, 3.8, 3], [-6.6, 4, 3]]) => (g: G, l: Light, x0: number, x1: number, z0: number, z1: number) => {
  box(g, x0, z0, x1 - x0, z1 - z0, l.of("#a8938c", 0.52));
  const rng = createRng(91);
  for (let z = -24, r = 0; z < 9.2; z += d, r++) for (let x = -23 - (r % 2) * w * 0.5; x < 23; x += w) {
    const n = fbm(x * 0.4 + 11, z * 0.4 + 7, 3), c = rgb(rng.pick(colours)), k = 0.62 + n * 0.42 + rng.range(-0.05, 0.07);
    box(g, x + 0.008, z + 0.008, w - 0.02, d - 0.02, l.of(c, k)); box(g, x + 0.012, z + 0.012, w - 0.03, 0.022, l.of("#fff3dc", k + 0.12, 0, 0.55));
    for (let i = 0; i < 3; i++) dot(g, x + rng.range(0.15, 0.85) * w, z + rng.range(0.2, 0.8) * d, w * rng.range(0.08, 0.26), l.of(rng.chance(0.5) ? "#fff0d6" : "#8a7078", k, 0, 0.14), d * rng.range(0.04, 0.12));
  }
  dapple(g, l, shade, "#6f5f88");
  if (l.mix.lamp) for (const [x, z] of lamps) glow(g, x, z, 5, "#ffb45c", 0.3 * l.mix.lamp);
};
