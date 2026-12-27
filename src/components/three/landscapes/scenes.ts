/** What is in each landscape. General kinds of place for now; a named city later is one more entry here.
 *  Leave the middle clear: about 3 m wide on the ground for whoever lives here, and the top of the sky for the weather. */
import { createRng } from "../../../game/rng";
import { box, clamp, cloud, dot, drybrush, fade, fir, fbm, type G, glow, hill, leaves, mountains, noise, poly, ridge, sky, smooth, water, wisps, woods } from "./brush";
import { block, home, lanterns, tower } from "./buildings";
import { css, type Light, mix, rgb } from "./light";

export const LANDS = ["seaside", "mountains", "old-town", "big-city"] as const;
export type LandName = (typeof LANDS)[number];

type Area = { x0: number; x1: number; y0: number; y1: number };
export type Flat = { z: number; area: Area; fine?: Area; dots?: number; sharp?: number; paint: (g: G, l: Light) => void };
export type Scene = {
  flats: Flat[];
  /** The ground, seen from above, in metres: x across and z towards you. */
  floor: { back: number; paint: (g: G, l: Light, x0: number, x1: number, z0: number, z1: number) => void };
  /** Blades of grass, if any grow here. */
  grass?: { colours: [string, string, string]; flowers: string[]; tall: number };
  /** Small things that move. */
  smoke?: [number, number, number][]; glints?: { z: number; y0: number; y1: number; x0: number; x1: number }; birds?: { y: number; z: number };
  /** Where lamplight falls from, onto whoever is standing here. */
  lamps?: [number, number, number][];
};

const SKY: Area = { x0: -68, x1: 68, y0: -6, y1: 27 }, SKY_FINE: Area = { x0: -17, x1: 17, y0: 0, y1: 18 };
const FAR: Area = { x0: -37, x1: 37, y0: -5.5, y1: 14 }, FAR_FINE: Area = { x0: -11.5, x1: 11.5, y0: -3.5, y1: 12 };
const heaven = (clouds: [x: number, y: number, w: number, seed: number, high?: number, clear?: number][], thin = 7): Flat => ({
  z: -32, area: SKY, fine: SKY_FINE, dots: 14, sharp: 56,
  paint: (g, l) => {
    sky(g, l, SKY.x0, SKY.x1, 25, 1.9);
    wisps(g, l, -60, 60, 9, 19, thin * 4, 3);
    for (const c of clouds) cloud(g, l, ...c);
    box(g, SKY.x0, -6, 136, 11, fade(g, 5, 1.6, css(rgb(l.mix.haze), 0), css(rgb(l.mix.haze), 0.6)));
  },
});
const GREEN: [string, string, string, string] = ["#3a7a52", "#5a9e50", "#8fc454", "#cbe57a"];
const FIR: [string, string, string] = ["#2c5f55", "#3f7f5c", "#7db069"];

/* ------------------------------------------------------------------ seaside */
const cape = (x: number) => 0.3 + 1.45 * smooth(0.9, 1.75, x) ** 0.6 + 4.4 * smooth(1.2, 11, x) + (noise(x * 0.8, 3) - 0.5) * 0.7 * smooth(1, 4, x) + 2 * smooth(14, 30, x);
const seaside: Scene = {
  flats: [
    heaven([[-25, 3.2, 15, 11], [26, 3.4, 17, 12], [-47, 3, 14, 13], [48, 3, 16, 14], [6.2, 5.4, 12.5, 15, 0.56], [-7.4, 2.7, 8, 16, 0.4], [-13.5, 8.8, 5, 17, 0.3, 0.9]]),
    {
      z: -29.2, area: FAR, fine: FAR_FINE,
      paint: (g, l) => {
        // Islands, then the sea, then the headland the village sits on.
        hill(g, -37, -4, (x) => 1.86 + 1.5 * clamp(noise(x * 0.16 + 4, 2) * 1.8 - 0.62) * smooth(-4, -8, x), 1.8, l.of("#6f9fb0", 0.7, 0.66));
        hill(g, -20, 3, (x) => 1.86 + 0.9 * clamp(noise(x * 0.3, 8) * 1.7 - 0.6) * smooth(3, 0, x), 1.8, l.of("#5f8f92", 0.65, 0.45));
        water(g, l, -37, 37, 1.9, -5.5, { deep: "#2a7fb5", mid: "#58bccb", shine: l.from * 3.4, seed: 5 });
        // The lighthouse on its rock.
        const lx = -5.1;
        hill(g, lx - 2.3, lx + 1.7, (x) => 1.35 + 1.25 * Math.exp(-(((x - lx) / 0.95) ** 2)) + (noise(x * 4, 1) - 0.5) * 0.22, 1.35, l.of("#8a8f9c", 0.55, 0.12), 0.04);
        hill(g, lx - 1.2, lx + 0.9, (x) => 1.9 + 0.78 * Math.exp(-(((x - lx) / 0.8) ** 2)) + (noise(x * 6, 2) - 0.5) * 0.12, 1.9, l.of("#86b862", 0.8, 0.12), 0.04);
        for (let k = 0; k < 5; k++) { const w0 = 0.36 - k * 0.028, y = 2.5 + k * 0.42, c = k % 2 ? "#f0705e" : "#fff6ea"; box(g, lx - w0 / 2, y, w0, 0.43, l.of(c, 0.45, 0.08)); box(g, l.from < 0 ? lx - w0 / 2 : lx - w0 * 0.1, y, w0 * 0.6, 0.43, l.of(c, 0.98, 0.08)); }
        box(g, lx - 0.2, 4.6, 0.4, 0.07, l.of("#54506a", 0.5)); box(g, lx - 0.1, 4.66, 0.2, 0.24, l.mix.lamp ? "#fff0b8" : l.of("#bfe3ee", 0.9)); poly(g, [[lx - 0.16, 4.9], [lx + 0.16, 4.9], [lx, 5.14]], l.of("#e0604f", 0.8));
        if (l.mix.lamp) { glow(g, lx, 4.78, 2.6, "#ffe9a8", 0.8 * l.mix.lamp); g.save(); g.globalCompositeOperation = "lighter"; for (const s of [-1, 1]) { const f = g.createLinearGradient(lx, 0, lx + s * 9, 0); f.addColorStop(0, `rgba(255,233,170,${0.34 * l.mix.lamp})`); f.addColorStop(1, "rgba(255,233,170,0)"); poly(g, [[lx, 4.78], [lx + s * 9, 5.5], [lx + s * 9, 4.4]], f); } g.restore(); }
        // The headland: rock below, turf above.
        const foot = (x: number) => 0.55 - 0.9 * smooth(3, 12, x) + (noise(x * 2.2, 6) - 0.5) * 0.3;
        g.fillStyle = l.of("#c4a694", 0.5, 0.1); g.beginPath(); g.moveTo(0.95, foot(1)); for (let x = 0.95; x <= 37; x += 0.06) g.lineTo(x, Math.max(foot(x), cape(x) + (noise(x * 5, 1) - 0.5) * 0.12)); for (let x = 37; x >= 0.95; x -= 0.06) g.lineTo(x, foot(x)); g.fill();
        const rng = createRng(41);
        for (let i = 0; i < 1700; i++) { const x = 1.3 + rng.next() ** 1.6 * 35, t = rng.next(), y = foot(x) + 0.08 + t * (cape(x) - foot(x) - 0.4); poly(g, [[x, y], [x + 0.05, y + 0.26], [x + 0.17, y + 0.2], [x + 0.14, y - 0.08]], l.of(rng.pick(["#e3c9ae", "#c4a595", "#f0dcbc", "#b59d98"]), clamp(0.2 + t * 0.55 + noise(x * 1.1, y * 0.5) * 0.7 - 0.15 + rng.range(-0.14, 0.14)), 0.1)); }
        g.save(); g.beginPath(); g.moveTo(1.2, 9); for (let x = 1.2; x <= 37; x += 0.1) g.lineTo(x, cape(x) - (0.35 + 2.1 * smooth(2, 9, x)) * (0.45 + noise(x * 1.3, 4) * 0.9 + noise(x * 5, 9) * 0.25)); g.lineTo(37, 14); g.lineTo(1.2, 14); g.clip();
        hill(g, 1.2, 37, cape, -2, fade(g, 7, 1.5, l.of("#b5d768", 1, 0.08), l.of("#6fae58", 0.6, 0.08)));
        for (let i = 0; i < 1500; i++) { const x = rng.range(1.2, 37); dot(g, x, cape(x) - rng.next() ** 1.4 * 3, rng.range(0.08, 0.28), l.of(rng.pick(["#8cc45c", "#c9e27c", "#66a656", "#a5d062"]), rng.range(0.45, 1), 0.08, 0.6), rng.range(0.03, 0.07), 0.25); }
        g.restore();
        for (let i = 0; i < 60; i++) { const x = 9 + rng.next() * 28, y = foot(x) + (0.25 + rng.next() * 0.6) * (cape(x) - foot(x)); leaves(g, l, x, y, rng.range(0.2, 0.5), { colours: GREEN, seed: 1500 + i, far: 0.1, many: 0.3, leaf: 0.18, flat: 0.7 }); }
        // Foam where they meet, and the reflection of the rock.
        for (let i = 0; i < 520; i++) { const x = rng.range(1.7, 37); dot(g, x, foot(x) - rng.next() ** 2 * 0.3, rng.range(0.06, 0.24), css(rgb(l.mix.cloud[2]), 0.6), rng.range(0.012, 0.04)); }
        // Whitewashed houses, stepping down to the harbour.
        const wall = ["#fff8ec", "#ffe9d2", "#fdf3f0", "#ffdccb", "#eaf3f7"], tile = ["#e98a62", "#d9735a", "#5f9fc4", "#f0a070", "#4f8fb8"], spots: [number, number, number][] = [];
        for (let row = 0; row < 6; row++) for (let i = 0; i < 9; i++) { const x = 2.7 + row * 0.72 + i * 1.02 + rng.range(-0.16, 0.16), y = cape(x + 0.4) - 0.2 - (5 - row) * 0.0 - row * 0.62 + 0.05; if (y > foot(x) + 0.25 && x < 14.5 && x > 2.4) spots.push([x, y, row]); }
        spots.sort((a, b) => a[2] - b[2]).forEach(([x, y], i) => {
          if (rng.chance(0.26)) leaves(g, l, x + 0.3, y + 0.25, 0.42, { colours: GREEN, seed: 900 + i, far: 0.1, many: 0.4, leaf: 0.17 });
          else home(g, l, { x, y, w: rng.range(0.66, 0.94), h: rng.range(0.5, 0.86), roof: rng.range(0.2, 0.42), seed: 300 + i, wall: rng.pick(wall), tile: rng.pick(tile), far: 0.08, along: rng.chance(0.55), floors: rng.chance(0.6) ? 2 : 1, bays: 2, chimney: rng.chance(0.35), shutters: rng.chance(0.5) ? "#5fa3bd" : undefined });
        });
        // Sails out on the bay.
        for (const [x, y, s, c] of [[-1.9, 0.95, 0.62, "#fff8ec"], [-8.6, 1.45, 0.34, "#ffd9c4"], [0.6, 1.5, 0.3, "#fff8ec"], [-14, 0.9, 0.7, "#ffe2a8"], [-3.6, 1.62, 0.2, "#ffffff"]] as const) {
          for (let k = 0; k < 9; k++) dot(g, x + rng.range(-0.3, 0.3) * s, y - 0.06 - k * 0.055 * s, s * 0.34 * (1 - k / 12), l.of(c, 0.9, 0, 0.3), 0.014);
          poly(g, [[x - s * 0.5, y + s * 0.13], [x + s * 0.55, y + s * 0.15], [x + s * 0.36, y - s * 0.06], [x - s * 0.36, y - s * 0.06]], l.of("#a5583e", 0.6));
          poly(g, [[x + s * 0.03, y + s * 0.2], [x + s * 0.03, y + s * 1.42], [x + s * 0.52, y + s * 0.26]], l.of(c, l.from > 0 ? 1 : 0.62)); poly(g, [[x - s * 0.03, y + s * 0.2], [x - s * 0.03, y + s * 1.3], [x - s * 0.42, y + s * 0.24]], l.of(c, l.from < 0 ? 1 : 0.62));
        }
        drybrush(g, -37, 37, -3, 8, 2600, 9, 0.35);
      },
    },
    {
      z: -8.4, area: { x0: -16, x1: 16, y0: -1.4, y1: 7.4 }, fine: { x0: -6.5, x1: 6.5, y0: -1, y1: 5.6 }, dots: 56, sharp: 150,
      paint: (g, l) => {
        // A pine the wind has bent, a fence, and thrift growing along the edge of the cliff.
        const trunk = (x: number, s: number, dir: number, seed: number) => {
          g.lineCap = "round";
          for (const [w, k, off] of [[0.34, 0.25, 0], [0.2, 0.62, 0.05 * l.from], [0.07, 1, 0.1 * l.from]] as const) { g.strokeStyle = l.of("#9a6b4e", k); g.lineWidth = w * s; g.beginPath(); g.moveTo(x + off * s, -0.4); g.bezierCurveTo(x + 0.1 * dir * s + off * s, 1.2 * s, x + 0.9 * dir * s + off * s, 1.7 * s, x + 1.15 * dir * s + off * s, 3.2 * s); g.stroke(); }
          for (const [dx, dy, r, i] of [[1.9, 3.0, 0.75, 0], [0.4, 3.25, 0.72, 1], [1.2, 3.75, 0.95, 2], [2.5, 3.5, 0.62, 3], [0.0, 3.95, 0.5, 4]]) leaves(g, l, x + dx * dir * s, dy * s, r * s, { colours: ["#2f6b58", "#4b8f58", "#86ba5c", "#c4dd7c"], seed: seed + i, flat: 0.52, leaf: 0.085, many: 1.6 });
        };
        trunk(-5.1, 1, 1, 60); trunk(10.6, 1.2, -1, 70); trunk(-13.6, 1.15, 1, 80);
        const rng = createRng(19);
        for (let x = -16; x < 16; x += 0.95) {
          const y = -0.15 + noise(x, 2) * 0.12, t = rng.range(-0.05, 0.05), c = (k: number) => l.of(l.snow ? "#f3f7ff" : "#f4e6cf", k);
          if (Math.abs(x + 0.3) < 1.1) continue;
          poly(g, [[x - 0.055, y - 0.4], [x + 0.055, y - 0.4], [x + 0.05 + t, y + 0.84], [x - 0.05 + t, y + 0.88]], l.of("#e9d6ba", 0.7));
          if (Math.abs(x + 0.95 + 0.3) > 1.1) for (const h of [0.34, 0.64]) poly(g, [[x, y + h], [x + 0.95, y + h + rng.range(-0.05, 0.05)], [x + 0.95, y + h + 0.09], [x, y + h + 0.1]], c(0.85));
        }
        for (let x = -16; x < 16; x += 0.62) leaves(g, l, x + rng.range(-0.2, 0.2), -0.25 + rng.range(-0.08, 0.06), rng.range(0.28, 0.5) * (Math.abs(x) < 1.8 ? 0.6 : 1), { colours: GREEN, seed: Math.round(x * 100) + 5000, many: 0.5, leaf: 0.15, flat: 0.8, blooms: rng.chance(0.6) ? [rng.pick(["#ff9fbe", "#fff3f6", "#ffd766", "#c7a4f0"])] : undefined });
      },
    },
  ],
  floor: { back: -8.6, paint: (g, l, x0, x1, z0, z1) => turf(g, l, x0, x1, z0, z1, ["#79b552", "#a9d45c", "#dbe28a"], "#f0dcae") },
  grass: { colours: ["#79b552", "#a9d45c", "#dbe28a"], flowers: ["#ffffff", "#ffb3cd", "#fff2a8", "#d9b8ff"], tall: 0.85 },
  glints: { z: -29.1, y0: -3.4, y1: 1.7, x0: -14, x1: 3 }, birds: { y: 6.4, z: -26 },
};

/* ------------------------------------------------------------------ mountains */
const PEAKS = [{ x: 3.9, y: 10.6, w: 8.2 }, { x: -7.4, y: 8.3, w: 7.4 }, { x: -2.2, y: 5.6, w: 4.6 }, { x: 11.6, y: 7.6, w: 6.4 }, { x: -17.5, y: 9.6, w: 9 }, { x: 21, y: 9.3, w: 9 }, { x: -29, y: 7.6, w: 8 }, { x: 32, y: 7.8, w: 8 }];
const LAKE = 1.05;
const alps: Scene = {
  flats: [
    heaven([[-27, 4, 15, 21], [28, 4.4, 14, 22], [-50, 3.4, 15, 23], [51, 3.6, 15, 24], [-9.4, 7.4, 9, 25, 0.44], [11.5, 8.4, 7, 26, 0.36], [0.4, 12.6, 4.4, 27, 0.26, 0.85]]),
    {
      z: -29.2, area: FAR, fine: FAR_FINE, dots: 24,
      paint: (g, l) => {
        const detail = Math.abs(g.getTransform().a) > 50 ? 44 : 14;
        mountains(g, l, -37, 37, PEAKS.map((p) => ({ ...p, x: p.x * 1.06 - 3, y: p.y * 0.72 + 0.6, w: p.w * 0.7 })), 0.5, { rock: "#7f8fb4", sunny: "#b3b9cf", far: 0.62, snow: 4.6, seed: 8, detail: detail * 0.7 });
        mountains(g, l, -37, 37, PEAKS, 0.5, { rock: "#6c7396", sunny: "#c2ada6", far: 0.24, snow: 5.1, seed: 3, detail });
        box(g, -37, -5.5, 74, 6.4, l.of("#8fb2b4", 0.7, 0.6));
      },
    },
    {
      z: -25, area: { x0: -34, x1: 34, y0: -5, y1: 6.5 }, fine: { x0: -10, x1: 10, y0: -3.6, y1: 5 }, sharp: 96,
      paint: (g, l) => {
        const back = ridge(31, 1.7, 2.5, 5.5), low = (x: number) => ridge(37, 0.8, 1.2, 3.4)(x) + 1.7 * smooth(3, 13, Math.abs(x + 0.5));
        hill(g, -34, 34, back, LAKE, fade(g, 4, LAKE, l.of("#6b9f7c", 0.8, 0.42), l.of("#a8c98a", 0.8, 0.52)));
        woods(g, l, -34, 34, back, 1.6, { colour: "#4a8070", bright: "#8cbb7a", far: 0.38, size: 0.17, seed: 4 });
        // The lake holds the whole valley upside down.
        const s = l.mix.sky.map(rgb);
        box(g, -34, -5, 68, LAKE + 5, fade(g, LAKE, -4, css(mix(l.tone("#7fc0c8", 0.9), s[2], 0.45)), css(mix(l.tone("#4fa6bd", 0.8), s[1], 0.3)), l.of("#2b7f9e", 0.6)));
        g.save(); g.beginPath(); g.rect(-34, -5, 68, LAKE + 5); g.clip(); g.globalAlpha = 0.5; g.translate(0, LAKE * 1.7); g.scale(1, -1);
        g.scale(1, 0.62); mountains(g, l, -34, 34, PEAKS, 0.5, { rock: "#6c7396", sunny: "#c2ada6", far: 0.3, snow: 5.1, seed: 3, detail: 14 }); g.scale(1, 1 / 0.62);
        hill(g, -34, 34, (x) => LAKE + (low(x) - LAKE) * 0.75, LAKE, l.of("#3f7d68", 0.5, 0.1));
        g.restore();
        const rng = createRng(6);
        for (let i = 0; i < 1500; i++) { const d = rng.next() ** 1.5, x = rng.range(-34, 34); dot(g, x, LAKE - 0.04 - d * 5, (0.12 + d * 0.8) * rng.range(0.5, 1.2), rng.chance(0.5) ? css(mix(s[2], rgb("#ffffff"), 0.5), 0.3) : l.of("#2f8a9c", 0.5, 0, 0.22), 0.008 + d * 0.03); }
        // The near shore: firs down to the water, and a few roofs among them.
        hill(g, -34, 34, low, LAKE - 0.12, l.of("#5f9f5c", 0.7, 0.12));
        woods(g, l, -34, 34, low, 0.8, { colour: "#3f7a58", bright: "#a5cc68", far: 0.12, size: 0.14, seed: 14, rows: 4 });
        for (let i = 0; i < 150; i++) { const x = rng.range(-34, 34); if (Math.abs(x + 0.6) < 2.3) continue; fir(g, l, x, LAKE + rng.next() * (low(x) - LAKE) * 0.8 - 0.1, rng.range(0.7, 1.5), { colours: FIR, far: 0.12, seed: 200 + i }); }
        ([[-3.9, 1.1], [-3.0, 1.0], [3.2, 1.05], [4.3, 1.2], [-5.1, 1.3]] as const).forEach(([x, y], i) => home(g, l, { x, y, w: 0.72, h: 0.4, roof: 0.36, seed: 60 + i, wall: "#f7e4c6", tile: "#9a5a48", far: 0.06, floors: 1, bays: 2, beams: "#7a5240", chimney: i % 2 === 0 }));
        drybrush(g, -34, 34, -4, 5, 2400, 5, 0.3);
      },
    },
    {
      z: -10.4, area: { x0: -19, x1: 19, y0: -1.4, y1: 9.4 }, fine: { x0: -6.8, x1: 6.8, y0: -1, y1: 7 }, dots: 50, sharp: 140,
      paint: (g, l) => {
        const rng = createRng(3), stand: [number, number, number][] = [[-6.8, 0, 7.2], [-9.4, 0.1, 6], [-4.75, 0, 5.1], [-12.4, 0, 7.6], [-15.5, 0.1, 6.6], [-18, 0, 7.8], [7.6, 0, 6.8], [10, 0.1, 7.9], [12.6, 0, 6], [15.2, 0, 7.6], [17.9, 0, 6.6], [-3.55, -0.05, 3.1], [6.1, 0.05, 4.6]];
        stand.sort((a, b) => b[2] - a[2]).forEach(([x, y, h], i) => fir(g, l, x, y - 0.3, h, { colours: FIR, seed: 40 + i }));
        g.save(); g.globalCompositeOperation = "source-atop"; box(g, -19, -1.4, 38, 5, fade(g, 3.4, -0.4, css(rgb(l.mix.haze), 0), css(rgb(l.mix.haze), 0.42))); g.restore();
        // Somebody's cabin, with the stove lit.
        home(g, l, { x: 2.15, y: -0.2, w: 2.7, h: 1.75, roof: 1.35, seed: 8, wall: "#c98d5e", tile: "#8f5548", floors: 1, bays: 3, door: true, flowers: true, shutters: "#4f8a78", chimney: true, beams: "#8a5a40", lived: true });
        for (let k = 0; k < 7; k++) for (let j = 0; j < 4 - (k % 2); j++) { dot(g, 5.02 + j * 0.17 + (k % 2) * 0.08, -0.08 + k * 0.14, 0.082, l.of("#8a5a40", 0.5)); dot(g, 5.02 + j * 0.17 + (k % 2) * 0.08, -0.08 + k * 0.14, 0.062, l.of("#edc790", 0.85)); }
        for (const [x, r] of [[-2.7, 0.42], [-4.2, 0.6], [6.6, 0.55], [-8, 0.7], [9, 0.6]]) { dot(g, x, -0.1, r, l.of("#8f94a8", 0.35), r * 0.7); dot(g, x + r * 0.14 * l.from, 0.02, r * 0.8, l.of(l.snow ? "#f4f8ff" : "#c3c4cd", 0.85), r * 0.5); dot(g, x - r * 0.2, -0.05 + r * 0.1, r * 0.3, l.of("#9dbb6a", 0.8, 0, 0.8), r * 0.16); }
        for (let x = -19; x < 19; x += 0.7) leaves(g, l, x, -0.32 + rng.range(-0.06, 0.06), rng.range(0.26, 0.46), { colours: GREEN, seed: Math.round(x * 100) + 7000, many: 0.45, leaf: 0.15, blooms: rng.chance(0.55) ? [rng.pick(["#a99cff", "#ffffff", "#ffd766", "#ff9fbe"])] : undefined });
      },
    },
  ],
  floor: { back: -10.6, paint: (g, l, x0, x1, z0, z1) => turf(g, l, x0, x1, z0, z1, ["#5f9f55", "#93c65a", "#c5dc78"], "#d3e08e") },
  grass: { colours: ["#5f9f55", "#93c65a", "#c5dc78"], flowers: ["#ffffff", "#8f9cff", "#ffe37a", "#c7a4f0"], tall: 1 },
  smoke: [[2.98, 2.7, -10.3]], glints: { z: -24.9, y0: -3, y1: 0.9, x0: -11, x1: 11 }, birds: { y: 7.4, z: -26 }, lamps: [[2.8, 1.5, -2.6]],
};

/* ------------------------------------------------------------------ old town */
const WALLS = ["#ffeccb", "#f9d9b8", "#ffe0d0", "#f3e6d8", "#fbe3a8", "#e8dfe8", "#dfe9df"], TILES = ["#d9704f", "#c65f4c", "#e58a5c", "#a85a5c", "#c97a58"], SHUT = ["#4f8a8a", "#7a6aa8", "#5a8f62", "#b8605c", "#4f7fa8"];
const town: Scene = {
  flats: [
    heaven([[-26, 3.8, 15, 31], [27, 4, 15, 32], [-49, 3.4, 15, 33], [50, 3.6, 14, 34], [-5.2, 7, 10, 35, 0.5], [9.8, 5.2, 9, 36, 0.44], [2.6, 13, 4, 37, 0.26, 0.85]]),
    {
      z: -29.2, area: FAR, fine: FAR_FINE,
      paint: (g, l) => {
        hill(g, -37, 37, ridge(12, 2.4, 3.6, 9), -5, fade(g, 6, 1, l.of("#7f9fc0", 0.8, 0.5), css(rgb(l.mix.haze))));
        const top = (x: number) => 1.6 + 3.2 * Math.exp(-(((x - 2.2) / 6.5) ** 2)) + 1.6 * Math.exp(-(((x + 17) / 7) ** 2)) + 1.8 * Math.exp(-(((x - 22) / 7) ** 2));
        hill(g, -37, 37, top, -5, fade(g, 5, -3, l.of("#86b070", 0.8, 0.3), l.of("#c9a58c", 0.5, 0.3)));
        woods(g, l, -37, 37, (x) => top(x) + 0.18, 0.7, { colour: "#4f8a62", bright: "#a5cc6c", far: 0.28, size: 0.24, seed: 7, rows: 3 });
        // The old tower at the top, and its smaller sisters.
        tower(g, l, 1.75, top(1.75) - 0.2, 1.05, 3.1, { wall: "#f0d8b4", tile: "#5f8fa8", far: 0.16, seed: 2, clock: true });
        home(g, l, { x: 2.35, y: top(3) - 0.35, w: 2.3, h: 1.25, roof: 1.05, seed: 91, wall: "#f0dcc0", tile: "#5f8fa8", far: 0.16, along: true, floors: 1, bays: 5 });
        tower(g, l, -9.6, top(-9.6) - 0.3, 0.62, 2.1, { wall: "#f3dcc4", tile: "#c65f4c", far: 0.24, seed: 5 });
        tower(g, l, 15.5, top(15.5) - 0.3, 0.7, 2.4, { wall: "#ead8c4", tile: "#5f8fa8", far: 0.24, seed: 6 });
        const rng = createRng(21);
        for (let row = 0; row < 8; row++) for (let x = -37 + (row % 2) * 0.5; x < 37; x += rng.range(0.85, 1.2)) {
          const y = top(x + 0.4) - 0.7 - row * 0.62 + rng.range(-0.1, 0.1), far = 0.26 - row * 0.024, i = Math.round(x * 10) + row * 1000;
          if (rng.chance(0.16)) { leaves(g, l, x + 0.4, y + 0.4, 0.45, { colours: GREEN, seed: i, far, many: 0.35, leaf: 0.18 }); continue; }
          home(g, l, { x, y, w: rng.range(0.8, 1.15), h: rng.range(0.6, 0.95), roof: rng.range(0.36, 0.7), seed: i, wall: rng.pick(WALLS), tile: rng.pick(TILES), far, along: rng.chance(0.5), floors: 2, bays: rng.chance(0.4) ? 3 : 2, chimney: rng.chance(0.4) });
        }
        drybrush(g, -37, 37, -4, 8, 2400, 15, 0.3);
      },
    },
    {
      z: -19.5, area: { x0: -26, x1: 26, y0: -1.2, y1: 8.6 }, fine: { x0: -7.6, x1: 7.6, y0: -0.8, y1: 7.6 }, dots: 40, sharp: 116,
      paint: (g, l) => {
        for (const s of [-1, 1]) for (let i = 7; i >= 0; i--) {
          const w = 2.5 + ((i * 7) % 3) * 0.32, x = s * (3.1 + i * 2.75) - w / 2, k = i + (s > 0 ? 20 : 0);
          home(g, l, { x, y: -0.15, w, h: 2.6 + ((i * 5 + (s > 0 ? 2 : 0)) % 4) * 0.42, roof: 1.4 + (i % 2) * 0.4, seed: 500 + k, wall: WALLS[(k * 3) % 7], tile: TILES[(k * 2) % 5], far: 0.1, beams: k % 3 ? "#8a5f4c" : undefined, shutters: k % 3 ? undefined : SHUT[k % 5], floors: 2, bays: 2, door: true, chimney: true, flowers: k % 2 === 0, along: k % 4 === 3 });
        }
        for (const x of [-1.62, 1.62, -4.6, 4.7]) leaves(g, l, x, 0.32, 0.5, { colours: GREEN, seed: 61 + Math.round(x * 9), far: 0.08, many: 0.6, blooms: ["#ff9fbe", "#ffd25e"] });
      },
    },
    {
      z: -12.6, area: { x0: -21, x1: 21, y0: -1, y1: 9.8 }, fine: { x0: -7, x1: 7, y0: -0.6, y1: 8.2 }, dots: 46, sharp: 134,
      paint: (g, l) => {
        for (const s of [-1, 1]) for (let i = 5; i >= 0; i--) {
          const w = 3.1 + (i % 2) * 0.5, x = s * (3.95 + i * 3.35) - w / 2, k = i + (s > 0 ? 11 : 0);
          home(g, l, { x, y: -0.1, w, h: 3.2 + ((i * 3 + (s > 0 ? 1 : 0)) % 3) * 0.5, roof: 1.9 + ((i + 1) % 2) * 0.35, seed: 700 + k, wall: WALLS[(k * 2 + 1) % 7], tile: TILES[(k + 1) % 5], far: 0.03, beams: k % 2 ? "#7d5344" : undefined, shutters: k % 2 ? undefined : SHUT[(k + 1) % 5], floors: 2, bays: 2, flowers: true, chimney: true, shop: i === 0 ? (s < 0 ? "#e8806c" : "#5f9fa0") : undefined, door: i > 0 });
        }
        lanterns(g, l, [-2.7, 4.1], [2.7, 4.4], 0.75, 11, 0.13, ["#ffcf74", "#ff9f86", "#ffe6a8", "#8fd0c4"]);
        // A blossom tree in a tub, and crates outside the shop.
        const lamp = (x: number) => { box(g, x - 0.035, -0.1, 0.07, 2.3, l.of("#4a4a62", 0.45)); poly(g, [[x - 0.13, 2.2], [x + 0.13, 2.2], [x + 0.18, 2.55], [x - 0.18, 2.55]], l.mix.lamp ? "#ffe9ae" : l.of("#eef2ea", 0.9)); poly(g, [[x - 0.23, 2.55], [x + 0.23, 2.55], [x, 2.8]], l.of("#4a4a62", 0.5)); glow(g, x, 2.38, 2.1, "#ffc765", 0.75 * l.mix.lamp); };
        lamp(-2.05); lamp(2.05); lamp(-9); lamp(9);
      },
    },
    {
      z: -6.6, area: { x0: -14, x1: 14, y0: -0.8, y1: 7.6 }, fine: { x0: -5, x1: 5, y0: -0.5, y1: 5.2 }, dots: 56, sharp: 170,
      paint: (g, l) => {
        for (const [x, s, seed, colours, blooms] of [[-3.7, 1, 5, ["#c76a92", "#e78fb0", "#ffb9cf", "#ffe3ea"], ["#ffffff", "#fff0f4"]], [6.6, 1.15, 9, GREEN, undefined], [-9.6, 1.2, 13, GREEN, undefined], [11.8, 1.1, 17, ["#c76a92", "#e78fb0", "#ffb9cf", "#ffe3ea"], ["#ffffff"]]] as [number, number, number, [string, string, string, string], string[] | undefined][]) {
          for (const [w, k, off] of [[0.26, 0.25, 0], [0.13, 0.75, 0.05 * l.from]] as const) { g.strokeStyle = l.of("#8f6654", k); g.lineWidth = w * s; g.beginPath(); g.moveTo(x + off, 0.1); g.quadraticCurveTo(x + 0.1 * s + off, 1.3 * s, x - 0.05 * s + off, 2.6 * s); g.moveTo(x + 0.05 * s + off, 1.5 * s); g.lineTo(x + 0.6 * s, 2.5 * s); g.moveTo(x + off, 1.7 * s); g.lineTo(x - 0.6 * s, 2.6 * s); g.stroke(); }
          for (const [dx, dy, r, i] of [[-0.7, 2.6, 0.75, 0], [0.75, 2.55, 0.72, 1], [0, 3.15, 0.95, 2], [-0.3, 2.3, 0.5, 3]]) leaves(g, l, x + dx * s, dy * s, r * s, { colours, seed: seed + i, blooms, leaf: 0.09, many: 1.7, flat: 0.8 });
          poly(g, [[x - 0.5 * s, 0.42], [x + 0.5 * s, 0.42], [x + 0.4 * s, -0.25], [x - 0.4 * s, -0.25]], fade(g, 0.4, -0.25, l.of("#d98a66", 0.85), l.of("#b06a56", 0.4))); box(g, x - 0.54 * s, 0.36, 1.08 * s, 0.12, l.of("#e9a37c", 0.95));
        }
        const rng = createRng(4), stall = (x: number) => { for (const [dx, dy, c] of [[0, 0, 0], [0.62, 0, 1], [0.3, 0.42, 2]]) { box(g, x + dx, -0.22 + dy, 0.56, 0.38, l.of("#c08a5c", 0.7)); for (const q of [0.09, 0.2]) box(g, x + dx, -0.22 + dy + q, 0.56, 0.025, l.of("#7d5540", 0.4)); for (let i = 0; i < 16; i++) dot(g, x + dx + rng.range(0.06, 0.5), 0.17 + dy + rng.next() * 0.1, 0.065, l.of([["#ff9d4d", "#ffc35c"], ["#e85d58", "#ff8a78"], ["#9ccc5c", "#f6df6c"]][c][i % 2], rng.range(0.6, 1))); } };
        stall(2.75); stall(-7.4);
      },
    },
  ],
  floor: { back: -22, paint: cobbles },
  smoke: [[-4.7, 5.45, -12.5], [3.35, 6, -12.5]], birds: { y: 7.6, z: -24 }, lamps: [[-2.6, 2.4, -2.2], [2.9, 2.2, -2.4]],
};

/* ------------------------------------------------------------------ big city */
const STONE = ["#e6c8ae", "#d9b0a0", "#c9b8c8", "#efd9b8", "#b8c4d6", "#e0a890"], GLASS = ["#8fb8d6", "#7fa8cc", "#a5c9d9", "#8f9fd0"];
const city: Scene = {
  flats: [
    heaven([[-25, 4.4, 16, 41], [25, 4.6, 16, 42], [-48, 4, 15, 43], [49, 4, 15, 44], [-6.4, 6.6, 11, 45, 0.52], [8.6, 8.6, 8, 46, 0.4], [1.6, 13.2, 4, 47, 0.26, 0.85]]),
    {
      z: -29.2, area: FAR, fine: FAR_FINE,
      paint: (g, l) => {
        const rng = createRng(8);
        hill(g, -37, 37, ridge(9, 1.6, 2, 8), -5.5, l.of("#8fa8c4", 0.8, 0.62));
        for (const [row, far, tall] of [[0, 0.62, 1], [1, 0.42, 0.9], [2, 0.26, 0.66]] as const) for (let x = -37; x < 37; ) {
          const w = rng.range(0.9, 2), mid = Math.exp(-(((x - 4.5) / 5.5) ** 2)) + 0.75 * Math.exp(-(((x + 8.5) / 4) ** 2)) + 0.5 * Math.exp(-(((Math.abs(x) - 24) / 8) ** 2)), top = (1.6 + mid * 6.4 * rng.range(0.55, 1)) * tall + rng.range(0, 0.9), glass = rng.chance(0.42);
          block(g, l, x, -5.5, w, top, { wall: glass ? rng.pick(GLASS) : rng.pick(STONE), glass, far, seed: Math.round(x * 100) + row * 9999, hat: top > 5 ? rng.pick(["step", "spire", "step", "flat"]) : rng.pick(["flat", "tank", "dome", "flat"]), cell: 0.26 });
          x += w * rng.range(0.86, 1.12);
        }
        box(g, -37, -5.5, 74, 7.6, fade(g, 2.1, -4, css(rgb(l.mix.haze), 0), css(rgb(l.mix.haze), 0.75)));
        drybrush(g, -37, 37, -4, 9, 2200, 25, 0.28, Math.PI / 2, 0.045);
      },
    },
    {
      z: -17, area: { x0: -25, x1: 25, y0: -5, y1: 9 }, fine: { x0: -7.4, x1: 7.4, y0: -4, y1: 7.6 }, dots: 40, sharp: 110,
      paint: (g, l) => {
        const rng = createRng(18);
        // Roofs just below ours in the middle; taller neighbours to either side.
        const tops: [number, number, number, "tank" | "garden" | "dome" | "flat" | "step"][] = [[-24.5, 3.4, 6.2, "tank"], [-21, 3, 4.4, "garden"], [-17.8, 3.2, 7, "step"], [-14.4, 3, 3.6, "tank"], [-11.2, 3.3, 5.6, "flat"], [-7.8, 2.6, 3.9, "garden"], [-5.4, 2.4, 1.9, "tank"], [-2.9, 2.5, 0.35, "garden"], [-0.3, 2.3, -0.35, "flat"], [2.1, 2.2, 0.75, "dome"], [4.3, 2.8, 2.7, "tank"], [7.3, 3, 5, "garden"], [10.5, 3.1, 3.4, "flat"], [13.8, 3.2, 6.6, "step"], [17.2, 3, 4.2, "tank"], [20.4, 4, 6, "garden"]];
        tops.forEach(([x, w, top, hat], i) => block(g, l, x, -5, w, top, { wall: STONE[(i * 5) % 6], far: 0.07 + rng.next() * 0.05, seed: 80 + i, hat, cell: 0.42 }));
        box(g, -25, -5, 50, 5, fade(g, 0, -4.4, css(rgb(l.mix.haze), 0), css(rgb(l.mix.haze), 0.6)));
      },
    },
    {
      z: -6.2, area: { x0: -14, x1: 14, y0: -0.6, y1: 6.6 }, fine: { x0: -5, x1: 5, y0: -0.4, y1: 5 }, dots: 56, sharp: 170,
      paint: (g, l) => {
        const rng = createRng(28);
        // The parapet, brick by brick.
        box(g, -14, -0.6, 28, 1.42, fade(g, 0.8, -0.3, l.of("#c77f68", 0.75), l.of("#a5614f", 0.4)));
        for (let r = 0; r < 9; r++) for (let x = -14 - (r % 2) * 0.17; x < 14; x += 0.34) box(g, x, -0.32 + r * 0.125, 0.31, 0.105, l.of(rng.pick(["#d08a70", "#c27a64", "#dc9c80", "#b86f5c"]), rng.range(0.5, 0.85)));
        box(g, -14, 0.8, 28, 0.14, l.of(l.snow ? "#f4f8ff" : "#f3dfc6", 0.98)); box(g, -14, 0.75, 28, 0.06, l.of("#8f6a60", 0.2));
        // Troughs of herbs and flowers, and a little lemon tree.
        for (const [x, w] of [[-4.6, 2.5], [2.3, 2.2], [-8.4, 2.6], [6, 2.7], [9.8, 2.6], [-12, 2.6]]) {
          for (let k = 0; k < 6; k++) leaves(g, l, x + ((k + 0.5) * w) / 6, 0.42 + (k % 2) * 0.12, 0.34, { colours: GREEN, seed: Math.round(x * 10) + k, many: 0.8, leaf: 0.12, blooms: [["#ff9fbe", "#fff"], ["#ffd25e", "#fff3b8"], ["#c7a4f0", "#fff"]][k % 3] });
          poly(g, [[x, 0.32], [x + w, 0.32], [x + w - 0.06, -0.3], [x + 0.06, -0.3]], fade(g, 0.32, -0.3, l.of("#9fc0b0", 0.8), l.of("#6f9488", 0.4))); box(g, x - 0.04, 0.27, w + 0.08, 0.09, l.of("#b9d6c6", 0.95));
        }
        const pot = (x: number, s: number, seed: number) => { g.strokeStyle = l.of("#8f6654", 0.5); g.lineWidth = 0.1 * s; g.beginPath(); g.moveTo(x, 0.1); g.lineTo(x + 0.04, 1.6 * s); g.stroke(); leaves(g, l, x, 1.95 * s, 0.72 * s, { colours: ["#2f7a55", "#4f9d54", "#86c458", "#c9e67c"], seed, many: 2, leaf: 0.1 }); if (!l.snow) for (let i = 0; i < 9; i++) { const a = rng.range(0, 6.28), d = rng.range(0.15, 0.6) * s; dot(g, x + Math.cos(a) * d, 1.95 * s + Math.sin(a) * d, 0.075 * s, l.of("#ffd84d", 0.95), 0.09 * s); } poly(g, [[x - 0.36 * s, 0.42], [x + 0.36 * s, 0.42], [x + 0.27 * s, -0.28], [x - 0.27 * s, -0.28]], fade(g, 0.4, -0.28, l.of("#e59a74", 0.9), l.of("#b56c56", 0.4))); };
        pot(-2.55, 1, 3); pot(5.35, 1.25, 7); pot(-6.4, 1.3, 11);
        for (const x of [-3.1, 3.35, -9.6, 9.9]) { box(g, x - 0.04, -0.3, 0.08, 3.9, l.of("#6b5560", 0.45)); box(g, x + (l.from < 0 ? -0.04 : 0.012), -0.3, 0.028, 3.9, l.of("#b89a90", 0.9)); }
        const warm = ["#ffd98a", "#ffe9b8", "#ffcf74"];
        lanterns(g, l, [-3.1, 3.55], [3.35, 3.55], 0.62, 15, 0.062, warm); lanterns(g, l, [-9.6, 3.55], [-3.1, 3.55], 0.6, 15, 0.062, warm); lanterns(g, l, [3.35, 3.55], [9.9, 3.55], 0.6, 15, 0.062, warm);
      },
    },
  ],
  floor: { back: -6.3, paint: deck },
  birds: { y: 6.6, z: -24 }, lamps: [[-1.8, 3, -2], [2, 3, -2]],
};

/* ------------------------------------------------------------------ what is underfoot */
/** One colour rule for soil and blades, so the grass melts into the ground. */
export function turfAt(x: number, z: number, [deep, fresh, sun]: string[]) {
  const n = noise(x * 0.42 + 9, z * 0.6 + 4) * 0.65 + noise(x * 1.3, z * 1.9) * 0.35, d = Math.hypot(x / 6.1, (z - 0.2) / 3.7) + (n - 0.5) * 0.28;
  return mix(mix(rgb(deep), rgb(fresh), clamp(n * 1.7 - 0.3)), rgb(sun), clamp((1.08 - d) * 3.2) * 0.8);
}
function turf(g: G, l: Light, x0: number, x1: number, z0: number, z1: number, colours: string[], dust: string) {
  const step = 0.16;
  for (let x = x0; x < x1; x += step) for (let z = z0; z < z1; z += step) box(g, x, z, step * 1.3, step * 1.3, css(l.grass(turfAt(x, z, colours), l.open - 0.04 + noise(x * 0.7, z * 0.9 + 30) * 0.2)));
  const rng = createRng(14);
  for (let i = 0; i < 2600; i++) { const x = rng.range(-8, 8), z = rng.range(-5, 5), d = Math.hypot(x / 6.1, z / 3.7); if (d < 1.05) dot(g, x, z, rng.range(0.05, 0.22), css(l.grass(rgb(rng.chance(0.5) ? dust : colours[1]), l.open + rng.range(-0.1, 0.15)), l.starry ? 0.16 : 0.3), rng.range(0.015, 0.05), rng.range(-0.3, 0.3)); }
  dapple(g, l, [[-5.4, 3.4, 3], [5.8, 3.8, 3], [-7.4, -2.4, 3], [7.6, -2, 3]], "#3f7a58");
}
/** The shadow of leaves somewhere overhead. */
function dapple(g: G, l: Light, spots: [number, number, number][], colour: string) {
  const rng = createRng(52);
  for (const [x, z, r] of spots) for (let i = 0; i < 150; i++) { const a = rng.range(0, 6.283), d = Math.sqrt(rng.next()) * r; dot(g, x + Math.cos(a) * d * 1.3, z + Math.sin(a) * d * 0.6, rng.range(0.12, 0.42), l.of(colour, 0.1, 0, 0.16 * (1.2 - d / r)), rng.range(0.06, 0.2), rng.range(-0.5, 0.5)); }
}
function cobbles(g: G, l: Light, x0: number, x1: number, z0: number, z1: number) {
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
function deck(g: G, l: Light, x0: number, x1: number, z0: number, z1: number) {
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

export const SCENES: Record<LandName, Scene> = { seaside, mountains: alps, "old-town": town, "big-city": city };
