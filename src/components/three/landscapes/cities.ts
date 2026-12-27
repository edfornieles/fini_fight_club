/** Cities people know, seen from a corner somebody might really stand on: the famous thing far off, an ordinary cosy street close by. */
import { createRng } from "../../../game/rng";
import { box, dot, drybrush, fade, type G, glow, hill, leaves, noise, poly, ridge, smooth, water, woods } from "./brush";
import { block, home, lanterns } from "./buildings";
import { cobbles, FAR, FAR_FINE, type Flat, GREEN, heaven, paving, type Scene } from "./common";
import { bicycle, cableBridge, cafe, clockTower, deco, front, type Front, gherkin, greatDome, ironTower, lampPost, observatory, opener, pagodaTower, palm, parliament, pavilion, pearlTower, phoneBox, spike, televisionTower, towerBridge, train, tree, twist, viaduct, wheels, whiteDomes } from "./landmarks";
import { css, type Light, rgb } from "./light";

const MID = { area: { x0: -21, x1: 21, y0: -1, y1: 10.4 }, fine: { x0: -7, x1: 7, y0: -0.6, y1: 8.4 }, dots: 46, sharp: 130 };
const BACK = { area: { x0: -26, x1: 26, y0: -1.2, y1: 9.4 }, fine: { x0: -7.6, x1: 7.6, y0: -0.8, y1: 8 }, dots: 40, sharp: 112 };
const NEAR = { area: { x0: -14, x1: 14, y0: -0.8, y1: 7.6 }, fine: { x0: -5, x1: 5, y0: -0.5, y1: 5.4 }, dots: 56, sharp: 165 };
const far = (paint: Flat["paint"]): Flat => ({ z: -29.2, area: FAR, fine: FAR_FINE, paint });
const haze = (g: G, l: Light, top: number, bottom: number, a = 0.7) => box(g, FAR.x0, bottom - 3, FAR.x1 - FAR.x0, top - bottom + 3, fade(g, top, bottom, css(rgb(l.mix.haze), 0), css(rgb(l.mix.haze), a)));
/** Ordinary roofs, out to the horizon. */
function roofs(g: G, l: Light, top: (x: number) => number, rows: number, o: { walls: string[]; tiles: string[]; far: number; seed: number; flat?: number }) {
  const rng = createRng(o.seed);
  for (let row = 0; row < rows; row++) for (let x = -37 + (row % 2) * 0.5; x < 37; x += rng.range(0.85, 1.25)) {
    const y = top(x) - row * 0.66 + rng.range(-0.1, 0.1), i = o.seed * 5000 + Math.round(x * 10) + row * 1000, air = o.far - row * 0.03;
    if (rng.chance(0.14)) leaves(g, l, x + 0.4, y + 0.45, 0.46, { colours: GREEN, seed: i, far: air, many: 0.35, leaf: 0.18 });
    else if (rng.chance(o.flat ?? 0)) block(g, l, x, y - 0.4, rng.range(0.9, 1.3), y + rng.range(0.8, 1.9), { wall: rng.pick(o.walls), far: air, seed: i, hat: rng.pick(["flat", "tank", "garden", "flat"]), cell: 0.24 });
    else home(g, l, { x, y, w: rng.range(0.85, 1.2), h: rng.range(0.7, 1.15), roof: rng.range(0.34, 0.6), seed: i, wall: rng.pick(o.walls), tile: rng.pick(o.tiles), far: air, along: rng.chance(0.6), floors: 2, bays: rng.chance(0.4) ? 3 : 2, chimney: rng.chance(0.5) });
  }
}
/** Both sides of a street, leaving the middle open to what is at the end of it. */
function street(g: G, l: Light, gap: number, y: number, wide: number, dress: (i: number, side: -1 | 1) => Omit<Front, "x" | "y" | "w" | "seed">, n: number, seed: number) {
  for (const s of [-1, 1] as const) for (let i = n - 1; i >= 0; i--) { const w = wide * (1 + ((i * 7 + (s > 0 ? 3 : 0)) % 3) * 0.05), x = s * (gap + wide * 0.5 + i * wide * 1.06) - w / 2; front(g, l, { x, y, w, seed: seed + i * 7 + (s > 0 ? 50 : 0), ...dress(i, s) }); }
}
/** Things that stand on the pavement rather than in it. */
const stand = (y: number, paint: Flat["paint"]): Flat["paint"] => (g, l) => { g.save(); g.translate(0, y); paint(g, l); g.restore(); };
/** A floor with the soft shadow each thing drops where it stands, and whatever the trees have let fall. */
const under = (paint: Scene["floor"]["paint"], z: number, at: [number, number][], fallen?: string[]): Scene["floor"]["paint"] => (g, l, x0, x1, z0, z1) => {
  paint(g, l, x0, x1, z0, z1);
  for (const [x, w] of at) for (let i = 0; i < 6; i++) dot(g, x - l.from * w * 0.12, z + 0.1 + i * 0.03, w * (0.62 - i * 0.06), l.of("#4a3f66", 0.3, 0, 0.09 * (0.4 + l.open * 0.6)), 0.36 - i * 0.03);
  if (fallen && !l.snow) { const rng = createRng(37); for (let i = 0; i < 420; i++) { const [tx] = at[i % at.length], x = tx + (rng.next() + rng.next() - 1) * 7, d = z + (rng.next() ** 1.7) * 9, s = rng.range(0.035, 0.075); dot(g, x + 0.02, d + 0.02, s, l.of("#4a3f66", 0.3, 0, 0.3), s * 0.5, i); dot(g, x, d, s, l.of(rng.pick(fallen), rng.range(0.7, 1)), s * 0.55, i); } }
};
const pick = <T,>(of: readonly T[], i: number) => of[((i % of.length) + of.length) % of.length];
const wall = (g: G, l: Light, y: number, colour: string, gapped = true) => {
  box(g, -16, y - 0.6, 32, 0.78, l.of(colour, 0.6)); if (gapped) for (let x = -16; x < 16; x += 0.3) { box(g, x, y + 0.16, 0.13, 0.46, l.of(colour, 0.7)); box(g, x + (l.from < 0 ? 0 : 0.08), y + 0.16, 0.05, 0.46, l.of("#fff6e6", 0.95)); }
  for (let x = -16; x < 16; x += 3.1) box(g, x - 0.2, y - 0.5, 0.4, 1.32, l.of(colour, 0.85));
  box(g, -16, y + 0.6, 32, 0.15, l.of(l.snow ? "#f4f8ff" : colour, 1)); box(g, -16, y + 0.57, 32, 0.045, l.of(colour, 0.15));
};

/** A little river boat with a row of windows. */
function boat(g: G, l: Light, x: number, y: number, s: number) { poly(g, [[x - s, y + s * 0.16], [x + s * 1.1, y + s * 0.2], [x + s * 0.9, y - s * 0.12], [x - s * 0.85, y - s * 0.12]], l.of("#3f5f86", 0.7)); box(g, x - s * 0.5, y + s * 0.18, s * 0.95, s * 0.26, l.of("#fff4e2", 0.95)); for (let i = 0; i < 5; i++) box(g, x - s * 0.44 + i * s * 0.18, y + s * 0.24, s * 0.11, s * 0.13, l.mix.lamp ? "#ffe2a0" : l.of("#6f9cb8", 0.7)); }
/** Old sails on the river. */
function junk(g: G, l: Light, x: number, y: number, s: number) { poly(g, [[x - s, y + s * 0.28], [x + s * 1.1, y + s * 0.34], [x + s * 0.8, y - s * 0.1], [x - s * 0.72, y - s * 0.1]], l.of("#8f5a44", 0.65)); for (const [dx, h, w] of [[-0.45, 1.25, 0.62], [0.3, 1.75, 0.85]]) for (let i = 0; i < 6; i++) poly(g, [[x + dx * s - w * 0.4 * s * (1 - i * 0.06), y + s * (0.3 + (h * i) / 6)], [x + dx * s + w * 0.6 * s * (1 - i * 0.09), y + s * (0.38 + (h * i) / 6)], [x + dx * s + w * 0.6 * s * (0.91 - i * 0.09), y + s * (0.36 + (h * (i + 0.9)) / 6)], [x + dx * s - w * 0.4 * s * (0.94 - i * 0.06), y + s * (0.3 + (h * (i + 0.9)) / 6)]], l.of("#e8794f", 0.7 + i * 0.05)); }
/** Something small going by on the water. */
const afloat = (paint: (g: G, l: Light, x: number, y: number, s: number) => void, s: number, y: number, from: number, to: number, secs: number, at: number) => ({ flat: { z: -28.2, area: { x0: -1.3 * s, x1: 1.4 * s, y0: y - 0.3 * s, y1: y + 2.4 * s }, dots: 110, paint: (g: G, l: Light) => paint(g, l, 0, y, s) }, from, to, secs, at, bob: 0.02 });

/* ------------------------------------------------------------------ London */
const BRICK = ["#d9a184", "#c98a74", "#e3bd9a", "#cf9680"], SLATE = ["#7f8ba0", "#8f8a98", "#a9705f"];
const london: Scene = {
  flats: [
    heaven([[-26, 3.6, 16, 51], [26, 3.8, 16, 52], [-48, 3.4, 15, 53], [49, 3.6, 15, 54], [-7.2, 6.4, 11, 55, 0.48], [8.6, 7.6, 9, 56, 0.4], [1.2, 12.6, 5, 57, 0.26, 0.85]], 10),
    far((g, l) => {
      hill(g, -37, 37, ridge(14, 2, 1.2, 9), -5, l.of("#8fa8b8", 0.8, 0.62));
      spike(g, l, -1.5, 1.6, 7.4, 0.72, 0.42); gherkin(g, l, -9.4, 1.6, 4.6, 0.36); gherkin(g, l, 24, 1.6, 4.4, 0.4); spike(g, l, 17, 1.6, 6, 0.7, 0.45);
      greatDome(g, l, -5.2, 2, 1.12, 0.26);
      roofs(g, l, (x) => 1.7 + noise(x * 0.4, 5) * 0.7, 2, { walls: BRICK, tiles: SLATE, far: 0.26, seed: 4, flat: 0.25 });
      parliament(g, l, 5.1, 12.4, 1.3, 1.55, 0.12); clockTower(g, l, 4.4, 1.25, 8.4, 0.08);
      woods(g, l, -37, 37, (x) => 1.55 + noise(x * 0.8, 3) * 0.35 - 0.5 * smooth(3.4, 4.4, x) * smooth(13, 12, x), 0.5, { colour: "#4f8a62", bright: "#a5cc6c", far: 0.16, size: 0.2, seed: 8, rows: 3 });
      box(g, -37, 0.72, 74, 0.5, l.of("#c9b49c", 0.75, 0.12)); water(g, l, -37, 37, 0.8, -5.5, { deep: "#4a83a0", mid: "#8fbcc0", shine: l.from * 3, seed: 15 });
      towerBridge(g, l, -9.6, 0.5, 0.98, 0.1);
      drybrush(g, -37, 37, -4, 9, 2000, 35, 0.3);
    }),
    { z: -8.6, area: { x0: -16, x1: 16, y0: -1.2, y1: 8.4 }, fine: { x0: -6, x1: 6, y0: -0.8, y1: 6 }, dots: 54, sharp: 150, paint: stand(0.36, (g, l) => {
      wall(g, l, -0.12, "#d9cbb8");
      tree(g, l, -4.1, -0.1, 1.15, 23, ["#4a7f52", "#6fa352", "#a5c85c", "#d6e27c"]); tree(g, l, 8.4, -0.1, 1.2, 29, ["#4a7f52", "#6fa352", "#a5c85c", "#d6e27c"]); tree(g, l, -12.4, -0.1, 1.2, 33, ["#4a7f52", "#6fa352", "#a5c85c", "#d6e27c"]);
      wheels(g, l, 4.35, -0.35, 1.35, "bus"); wheels(g, l, -10.2, -0.35, 1.35, "bus");
      for (const x of [-1.9, 1.95, 11.5, -7.6]) lampPost(g, l, x, -0.35, 2.5, "#3f4456", true);
      phoneBox(g, l, 2.95, -0.4, 2.25);
      // A bench, and somebody's window boxes come down to the river.
      const bench = (x: number) => { for (const h of [0.34, 0.62, 0.76]) box(g, x, h - 0.32, 1.5, 0.08, l.of("#a9704c", 0.8)); for (const d of [0.08, 1.36]) box(g, x + d, -0.38, 0.06, 0.84, l.of("#3f4456", 0.5)); }; bench(-3.55); bench(6.1);
      for (const x of [-4.9, -2, 5.6, 7.9, -8.8]) { poly(g, [[x - 0.34, 0.05], [x + 0.34, 0.05], [x + 0.25, -0.42], [x - 0.25, -0.42]], l.of("#8f98a8", 0.7)); leaves(g, l, x, 0.24, 0.4, { colours: GREEN, seed: 71 + Math.round(x), many: 0.8, leaf: 0.13, blooms: ["#ff7d92", "#ffffff", "#c7a4f0"] }); }
    }) },
  ],
  floor: { back: -8.8, paint: under(paving(["#dccfbe", "#cfc4ba", "#e6d8c2", "#c9bdb8"], 0.86, 0.54, [[-1.9, -8.2], [1.95, -8.2], [3, -7.6]]), -8.6, [[-4.1, 1.2], [8.4, 1.2], [-12.4, 1.2], [2.95, 0.9], [6, 3.6], [-8.5, 3.6], [-2.8, 1.7]], ["#e8c85c", "#a5c85c"]) },
  movers: [afloat(boat, 0.9, 0.12, 38, -38, 150, 0.54), afloat(boat, 0.7, 0.42, -38, 38, 210, 0.46)],
  glints: { z: -28.2, y0: -3.2, y1: 0.7, x0: -14, x1: 12 }, birds: { y: 7, z: -26 }, lamps: [[-1.9, 2.6, -2.6], [2, 2.6, -2.6]],
};

/* ------------------------------------------------------------------ New York */
const BROWN = ["#b9786a", "#a9685e", "#d0977c", "#c4856c", "#8f6a72"], DOORS = ["#4f7f86", "#7a4a5e", "#3f6f5c", "#5a5a94"];
const newYork: Scene = {
  flats: [
    heaven([[-26, 4.2, 16, 61], [26, 4.6, 16, 62], [-48, 4, 15, 63], [49, 4, 15, 64], [-6.8, 7.4, 10, 65, 0.5], [9.4, 8.4, 8, 66, 0.4], [1.4, 13.4, 4, 67, 0.26, 0.85]]),
    far((g, l) => {
      const rng = createRng(48);
      for (const [row, air] of [[0, 0.52], [1, 0.32]]) for (let x = -37; x < 37; ) { const w = rng.range(0.9, 1.7), mid = Math.exp(-(((x - 3) / 7) ** 2)) + 0.6 * Math.exp(-(((x + 11) / 5) ** 2)) + 0.4 * Math.exp(-(((x - 20) / 6) ** 2)), top = 1.9 + mid * 4.4 * rng.range(0.5, 1) * (row ? 0.75 : 1) + rng.range(0, 0.7); block(g, l, x, -1, w, top, { wall: rng.pick(["#e6c8ae", "#d9b0a0", "#c9b8c8", "#b8c4d6", "#8fb8d6"]), glass: rng.chance(0.3), far: air, seed: Math.round(x * 90) + row * 777, hat: rng.pick(["flat", "tank", "step", "flat"]), cell: 0.25 }); x += w * rng.range(0.9, 1.15); }
      deco(g, l, 2.7, 0.8, 9.6, 0.2, "steps"); deco(g, l, -3.7, 0.8, 7.7, 0.24, "fan"); deco(g, l, 15, 0.8, 7, 0.34, "steps");
      haze(g, l, 3, 0.6, 0.55); water(g, l, -37, 37, 0.75, -5.5, { deep: "#3f7f9f", mid: "#7fb8c4", shine: l.from * 3, seed: 25 });
      cableBridge(g, l, 0, 0.1, 0.92, 0.06); drybrush(g, -37, 37, -4, 9, 2000, 45, 0.3);
    }),
    { z: -12.6, ...MID, paint: stand(0.12, (g, l) => {
      street(g, l, 2.35, -0.12, 3.1, (i, s) => ({ floors: 3 + ((i + (s > 0 ? 1 : 0)) % 2), storey: 1.72, bays: 3, wall: pick(BROWN, i * 2 + (s > 0 ? 1 : 0)), trim: "#efcfb0", roof: "cornice", cap: pick(["#7f5a58", "#5f7f7c", "#8a5a4c"], i + s), brick: true, stoop: i > 0, door: i > 0 ? pick(DOORS, i + s) : undefined, shop: i === 0 ? (s < 0 ? "#3f7f72" : "#c9584c") : undefined, escape: i % 2 === 0, ivy: i % 2 ? s : undefined, boxes: ["#ff7d92", "#ffd25e", "#ffffff"] }), 6, 210);
      for (const x of [-2.1, 2.1, -8.8, 8.8]) lampPost(g, l, x, -0.12, 2.4, "#3f5a54");
      lanterns(g, l, [-2.35, 4.7], [2.35, 4.7], 0.6, 12, 0.07, ["#ffd98a", "#ffe9b8"]);
    }) },
    { z: -7.2, ...NEAR, paint: stand(0.36, (g, l) => {
      for (const [x, s, k] of [[-3.75, 1, 5], [9.4, 1.05, 9], [-9.8, 1.05, 13]]) tree(g, l, x, -0.2, s, k, ["#8f6a3a", "#c98f3f", "#efb94e", "#ffe08a"]);
      wheels(g, l, 2.35, -0.34, 1.02, "cab"); wheels(g, l, -7.6, -0.34, 1.02, "cab");
      const plug = (x: number) => { box(g, x - 0.11, -0.3, 0.22, 0.5, l.of("#e2604f", 0.85)); dot(g, x, 0.2, 0.12, l.of("#f08070", 1)); box(g, x - 0.19, -0.02, 0.38, 0.12, l.of("#f08070", 0.8)); }; plug(-2.35); plug(6.2);
      for (const x of [-3, 5.4]) { poly(g, [[x - 0.32, 0.12], [x + 0.32, 0.12], [x + 0.25, -0.34], [x - 0.25, -0.34]], l.of("#7f8a90", 0.7)); leaves(g, l, x, 0.32, 0.38, { colours: GREEN, seed: 171 + Math.round(x), many: 0.8, leaf: 0.13, blooms: ["#ffb35c", "#ff7d6c", "#ffe08a"] }); }
    }) },
  ],
  floor: { back: -22, paint: under(paving(["#d9c4b4", "#cdb8b0", "#e3d0bc", "#c6b2b2"], 0.82, 0.6, [[-2.1, -11.6], [2.1, -11.6], [-4, -11.4], [4, -11.4]]), -7.2, [[-3.75, 1.2], [9.4, 1.2], [-9.8, 1.2], [3.4, 2.4], [-6.5, 2.4], [5.4, 0.7]], ["#efb94e", "#ffe08a", "#d9843f"]) },
  smoke: [[-6.1, 7.7, -12.5]], glints: { z: -28.2, y0: -2.6, y1: 0.6, x0: -5, x1: 5 }, birds: { y: 7.8, z: -25 }, lamps: [[-2.4, 2.4, -2.4], [2.5, 2.4, -2.4]],
};

/* ------------------------------------------------------------------ Shanghai */
const LANE = ["#c9a08c", "#b98a7c", "#d9bca4", "#a98f90"], RED = ["#f0604c", "#f27a58", "#e9503f"];
const shanghai: Scene = {
  flats: [
    heaven([[-26, 3.8, 16, 71], [26, 4, 16, 72], [-48, 3.6, 15, 73], [49, 3.8, 15, 74], [-1.6, 6.2, 8, 75, 0.42], [10.4, 8, 8, 76, 0.42], [-10.6, 9.4, 6, 77, 0.32, 0.9]], 12),
    far((g, l) => {
      const rng = createRng(58);
      for (const [row, air] of [[0, 0.56], [1, 0.36]]) for (let x = -37; x < 37; ) { const w = rng.range(0.8, 1.5), mid = Math.exp(-(((x - 4) / 8) ** 2)) + 0.6 * Math.exp(-(((x + 13) / 6) ** 2)) + 0.4 * Math.exp(-(((x - 24) / 6) ** 2)), top = 1.7 + mid * 3.6 * rng.range(0.45, 1) * (row ? 0.7 : 1) + rng.range(0, 0.6); block(g, l, x, 0, w, top, { wall: rng.pick(["#a8c4dc", "#c9b8d0", "#8fb4d0", "#e0c4b8", "#b4d0d4"]), glass: rng.chance(0.65), far: air, seed: Math.round(x * 90) + row * 555, hat: rng.pick(["flat", "dome", "step", "flat"]), cell: 0.25 }); x += w * rng.range(0.95, 1.3); }
      twist(g, l, 4.6, 0.9, 9.6, 0.2); opener(g, l, 6.9, 0.9, 7.6, 0.24); pagodaTower(g, l, 2.9, 0.9, 6.3, 0.24); pearlTower(g, l, -2.75, 0.9, 7.4, 0.12);
      woods(g, l, -37, 37, (x) => 1.25 + noise(x, 3) * 0.25, 0.4, { colour: "#4f8a72", bright: "#a5cc7c", far: 0.2, size: 0.16, seed: 18, rows: 3 });
      water(g, l, -37, 37, 0.95, -5.5, { deep: "#4a8a9c", mid: "#a0c8bc", shine: l.from * 3, seed: 35 });
      drybrush(g, -37, 37, -4, 9, 2000, 55, 0.3);
    }),
    { z: -12.6, ...MID, paint: stand(0.12, (g, l) => {
      wall(g, l, 0.05, "#d6c8b8");
      street(g, l, 2.5, -0.12, 3.2, (i, s) => ({ floors: 2 + (i % 2), storey: 1.85, bays: 3, wall: pick(LANE, i + (s > 0 ? 2 : 0)), trim: "#f3ddc0", roof: "tile", cap: pick(["#6f7480", "#7f6a70"], i), brick: true, arch: i % 2 === 0, door: "#a83f3c", shop: i === 0 ? (s < 0 ? "#b8433c" : "#3f7f72") : undefined, shutters: i % 2 ? "#9f4a40" : undefined, ivy: i % 3 === 0 ? s : undefined, climber: "rose", boxes: ["#ff8fa6", "#ffd25e"] }), 6, 310);
      for (const h of [3.55, 4.75]) lanterns(g, l, [-2.7, h + 0.15], [2.7, h], 0.55, 8, 0.19, RED);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = s * (3 + i * 0.75), y = 1.62; box(g, x - 0.01, y, 0.02, 0.18, l.of("#5a4a50", 0.4)); dot(g, x, y - 0.14, 0.16, l.mix.lamp > 0.25 ? "#ff8a5c" : l.of("#e9503f", 0.85), 0.14); box(g, x - 0.07, y - 0.02, 0.14, 0.035, l.of("#ffd97a", 0.95)); glow(g, x, y - 0.14, 0.7, "#ff8a4c", 0.4 * l.mix.lamp); }
    }) },
    { z: -7.4, ...NEAR, paint: stand(0.36, (g, l) => {
      pavilion(g, l, 6.4, -0.3, 1.45, 0); pavilion(g, l, -9.4, -0.3, 1.45, 0);
      tree(g, l, -3.8, -0.2, 1, 5, ["#9f7a2c", "#d9a52f", "#ffd04a", "#fff09a"]); tree(g, l, 11, -0.2, 1.1, 9, ["#9f7a2c", "#d9a52f", "#ffd04a", "#fff09a"]);
      // Steamers of dumplings by the door.
      const stack = (x: number) => { box(g, x - 0.5, -0.34, 1, 0.46, l.of("#9f5f48", 0.65)); box(g, x - 0.54, 0.1, 1.08, 0.07, l.of("#d99a6c", 0.95)); for (let i = 0; i < 3; i++) { box(g, x - 0.28, 0.17 + i * 0.17, 0.56, 0.15, l.of("#e9c48c", 0.85)); box(g, x - 0.3, 0.17 + i * 0.17, 0.6, 0.035, l.of("#b98a58", 0.6)); } dot(g, x, 0.7, 0.29, l.of("#f3d6a4", 1), 0.07); }; stack(2.85); stack(-6.4);
      for (const x of [-2.85, 4.1]) { poly(g, [[x - 0.3, 0.12], [x + 0.3, 0.12], [x + 0.22, -0.36], [x - 0.22, -0.36]], l.of("#5f8fa8", 0.75)); leaves(g, l, x, 0.42, 0.42, { colours: GREEN, seed: 271 + Math.round(x), many: 0.9, leaf: 0.12, blooms: ["#ff9fbe", "#ffe3ea"] }); }
    }) },
  ],
  floor: { back: -22, paint: under(paving(["#cdbfb0", "#c0b4ae", "#d9cab4", "#b8aeb0"], 0.62, 0.62, [[-3, -11.6], [3, -11.6], [0, -11]]), -7.4, [[-3.8, 1.1], [11, 1.2], [2.85, 1.2], [6.4, 2.6], [-9.4, 2.6]], ["#ffd04a", "#fff09a", "#e8b030"]) },
  movers: [afloat(junk, 0.85, 0.1, -36, 36, 260, 0.49), afloat(junk, 0.6, 0.45, 36, -36, 320, 0.4)],
  smoke: [[2.85, 0.75, -7.3]], glints: { z: -28.2, y0: -2.6, y1: 0.8, x0: -5, x1: 5 }, birds: { y: 7.6, z: -25 }, lamps: [[-2.4, 2.6, -2.4], [2.5, 2.6, -2.4]],
};

/* ------------------------------------------------------------------ Berlin */
const PASTEL = ["#f6dfa8", "#f3c9b4", "#d9e3c8", "#f5e8d6", "#cfdce4", "#efd0c8"];
const berlin: Scene = {
  flats: [
    heaven([[-26, 3.6, 16, 81], [26, 3.8, 16, 82], [-48, 3.4, 15, 83], [49, 3.6, 15, 84], [-6.6, 6.2, 11, 85, 0.48], [10.6, 7, 8, 86, 0.42], [5, 13, 4, 87, 0.26, 0.85]]),
    far((g, l) => {
      hill(g, -37, 37, ridge(16, 1.9, 1.3, 9), -5, l.of("#8fb0a8", 0.8, 0.6));
      televisionTower(g, l, 2.5, 1.2, 10.4, 0.18); greatDome(g, l, -5.4, 1.6, 1.15, 0.22, "#e6d3bc", "#7fb8a4"); greatDome(g, l, 14, 1.6, 1, 0.3, "#e6d3bc", "#7fb8a4");
      roofs(g, l, (x) => 1.9 + noise(x * 0.4, 9) * 0.8, 6, { walls: PASTEL, tiles: ["#d0785c", "#b8685a", "#c9886c"], far: 0.28, seed: 6, flat: 0.12 });
      drybrush(g, -37, 37, -4, 9, 2000, 65, 0.3);
    }),
    { z: -19.5, ...BACK, paint: (g, l) => {
      viaduct(g, l, -26, 26, -0.15, 2.5, 0.08);
      for (const x of [-11, -6.2, 6.4, 11.4, 16, -16]) tree(g, l, x, -0.1, 1.15, 40 + Math.round(x), ["#4a8a52", "#6fae52", "#a5d05c", "#d3ea80"], 0.06);
    } },
    { z: -12.6, ...MID, paint: stand(0.12, (g, l) => {
      street(g, l, 2.75, -0.12, 3.5, (i, s) => ({ floors: 4 - (i % 2), storey: 1.6, bays: 3, wall: pick(PASTEL, i * 2 + (s > 0 ? 3 : 0)), trim: "#fffaf0", roof: i % 2 ? "tile" : "mansard", cap: pick(["#c9705c", "#8f8a98"], i), balconies: i % 2 === 0, door: pick(["#4f7a6c", "#8a5a48", "#5a6a94"], i + s), shop: i === 0 ? (s < 0 ? "#e2a53c" : "#5f8fa8") : undefined, ivy: i % 2 ? undefined : s, boxes: ["#ff7d92", "#ffffff", "#ffb35c"] }), 6, 410);
    }) },
    { z: -7, ...NEAR, paint: stand(0.36, (g, l) => {
      tree(g, l, -3.9, -0.2, 1.05, 5, ["#4a8a52", "#74b452", "#aed65c", "#dcee88"]); tree(g, l, 7.4, -0.2, 1.1, 9, ["#4a8a52", "#74b452", "#aed65c", "#dcee88"]); tree(g, l, -10, -0.2, 1.1, 15, ["#4a8a52", "#74b452", "#aed65c", "#dcee88"]);
      
      const table = (x: number) => { box(g, x, 0.36, 1.8, 0.09, l.of("#ffbf5c", 0.95)); for (const d of [0.16, 1.56]) box(g, x + d, -0.34, 0.08, 0.7, l.of("#5a6f64", 0.5)); box(g, x - 0.06, 0.06, 1.92, 0.07, l.of("#f0a848", 0.8)); for (const [d, c] of [[0.4, "#ffd97a"], [1.1, "#ffffff"], [1.35, "#f3a55c"]] as const) { box(g, x + d, 0.45, 0.12, 0.22, l.of(c, 0.95)); } }; table(2.25); table(4.6); table(-7.6);
      bicycle(g, l, -2.75, -0.36, 1.05, "#4fa3a0"); bicycle(g, l, 6.6, -0.36, 1.05, "#e8705c");
      for (const x of [-3.2, 3.4, -9.4, 9.8]) box(g, x - 0.035, -0.3, 0.07, 3.85, l.of("#6b5560", 0.45));
      const warm = ["#ffd98a", "#ff9f7a", "#ffe9b8", "#9fd8c4"]; lanterns(g, l, [-3.2, 3.5], [3.4, 3.5], 0.55, 14, 0.075, warm); lanterns(g, l, [-9.4, 3.5], [-3.2, 3.5], 0.55, 14, 0.075, warm); lanterns(g, l, [3.4, 3.5], [9.8, 3.5], 0.55, 14, 0.075, warm);
    }) },
  ],
  movers: [{ flat: { z: -19.2, area: { x0: -6.2, x1: 6.2, y0: 1.6, y1: 5.4 }, dots: 84, paint: (g, l) => train(g, l, -5.9, -0.15, 2.5, 0.08) }, from: -34, to: 34, secs: 17, wait: 15, at: 0.42 }],
  floor: { back: -22, paint: under(cobbles, -7, [[-3.9, 1.1], [7.4, 1.2], [-10, 1.2], [3.1, 1.8], [5.5, 1.8], [-6.7, 1.8]], ["#d3ea80", "#a5d05c"]) }, birds: { y: 7.4, z: -25 }, lamps: [[-2, 3, -2.4], [2.2, 3, -2.4]],
};

/* ------------------------------------------------------------------ Los Angeles */
const losAngeles: Scene = {
  flats: [
    heaven([[-28, 3.2, 14, 91, 0.3], [30, 3.4, 14, 92, 0.3], [-50, 3, 14, 93, 0.3], [51, 3, 14, 94, 0.3], [8.6, 8.8, 8, 95, 0.28, 0.9], [-8.2, 10.4, 6, 96, 0.24, 0.85]], 22),
    far((g, l) => {
      const back = ridge(25, 2.6, 3, 8), front1 = (x: number) => 1.5 + 2.7 * Math.exp(-(((x + 5.2) / 4.8) ** 2)) + 1.8 * Math.exp(-(((x + 19) / 8) ** 2)) + 1.7 * Math.exp(-(((x - 23) / 8) ** 2)) + noise(x * 0.8, 7) * 0.45;
      hill(g, -37, 37, back, -5, fade(g, 5.6, 1, l.of("#a98fa8", 0.8, 0.45), css(rgb(l.mix.haze))));
      const rng = createRng(68); for (let i = 0; i < 26; i++) { const x = 2.2 + rng.next() * 6.4, k = Math.exp(-(((x - 5) / 2) ** 2)); block(g, l, x, 0.5, rng.range(0.42, 0.72), 2 + k * rng.range(1.6, 4.4), { wall: rng.pick(["#c9b8c8", "#a8c4dc", "#e6c8ae", "#8fb4d0"]), glass: rng.chance(0.6), far: 0.36, seed: 600 + i, hat: rng.pick(["flat", "flat", "step"]), cell: 0.18 }); }
      haze(g, l, 3.2, 0.6, 0.6);
      hill(g, -37, 37, front1, -5, fade(g, 4.4, -1, l.of("#d9b878", 0.9, 0.14), l.of("#a8a866", 0.6, 0.14)));
      for (let i = 0; i < 1500; i++) { const x = rng.range(-37, 37); dot(g, x, front1(x) - rng.next() * 3.6, rng.range(0.08, 0.3), l.of(rng.pick(["#efd094", "#c9a566", "#b8b06c", "#e3bf80"]), rng.range(0.35, 1), 0.14, 0.5), rng.range(0.03, 0.08), 0.2); }
      for (let i = 0; i < 260; i++) { const x = rng.range(-37, 37), y = front1(x) - 0.1 - rng.next() ** 1.3 * 3.4; leaves(g, l, x, y, rng.range(0.12, 0.3), { colours: ["#3f6f52", "#5f8f52", "#93b45c", "#c4d47c"], seed: 1000 + i, far: 0.14, many: 0.16, leaf: 0.24 }); }
      observatory(g, l, -5, front1(-5) - 0.2, 0.62, 0.08);
      // White houses tucked into the hillside.
      for (let i = 0; i < 46; i++) { const x = rng.range(-36, 36), y = front1(x) - rng.range(0.9, 2.8); if (Math.abs(x + 5) < 1.8 && y > 2.6) continue; home(g, l, { x, y, w: rng.range(0.7, 1.1), h: rng.range(0.34, 0.5), roof: rng.range(0.16, 0.28), seed: 1300 + i, wall: rng.pick(["#fff4e4", "#ffe3cc", "#f6d9d0"]), tile: "#d9785a", far: 0.1, along: true, floors: 1, bays: 3 }); }
      for (let i = 0; i < 44; i++) { const x = rng.range(-36, 36); palm(g, l, x, front1(x) - rng.range(0.6, 2.4), rng.range(1, 1.9), 1400 + i, 0.12); }
      drybrush(g, -37, 37, -4, 9, 2000, 75, 0.3);
    }),
    { z: -15, area: { x0: -23, x1: 23, y0: -1.2, y1: 10 }, fine: { x0: -6.8, x1: 6.8, y0: -0.8, y1: 9.4 }, dots: 42, sharp: 116, paint: (g, l) => {
      // Low sunny houses with an arcade each, and the tall palms of the avenue.
      const villa = (x: number, w: number, c: string, seed: number) => { home(g, l, { x, y: -0.2, w, h: 1.9, roof: 0.62, seed, wall: c, tile: "#dd7a58", along: true, floors: 1, bays: 4, flowers: true, shutters: "#4f9a9c" }); for (let i = 0; i < 9; i++) leaves(g, l, x + w * (0.02 + i * 0.12), 0.05 + (i % 3) * 0.08, 0.42, { colours: GREEN, seed: seed * 9 + i, many: 0.6, leaf: 0.14, blooms: i % 2 ? ["#ff5fa0", "#ff8fc0"] : undefined }); };
      villa(-8, 4.9, "#fff0dc", 5); villa(3, 4.8, "#ffd9c4", 6); villa(-14.4, 5, "#ffe9b8", 7); villa(9.4, 5, "#fff4e4", 8); villa(-20.6, 5, "#ffd9c4", 9); villa(15.8, 5, "#ffe9b8", 10);
      for (const [x, h] of [[-3.15, 5.7], [-6.1, 8.6], [3.2, 6.3], [6.6, 7.8], [-10, 7.4], [10.4, 8.6], [-14.4, 8.4], [14.6, 7.4], [-19, 7.6], [19, 8.5]]) palm(g, l, x, -0.3, h, Math.round(x * 10) + 500);
    } },
    { z: -7, ...NEAR, paint: stand(0.36, (g, l) => {
      const rng = createRng(78); // a low white wall, with bougainvillea pouring over it
      box(g, -14, -0.6, 28, 1.16, fade(g, 0.5, -0.3, l.of("#fff4e2", 0.95), l.of("#ecd2bc", 0.55))); for (let i = 0; i < 160; i++) dot(g, rng.range(-14, 14), rng.range(-0.4, 0.5), rng.range(0.1, 0.4), l.of(rng.chance(0.5) ? "#ffffff" : "#d9b8a8", 0.8, 0, 0.2), 0.04);
      box(g, -14, 0.52, 28, 0.13, l.of(l.snow ? "#f4f8ff" : "#e08a68", 0.95)); for (let x = -14; x < 14; x += 0.3) box(g, x, 0.52, 0.02, 0.13, l.of("#a9563f", 0.3));
      for (const [x, r] of [[-3.3, 0.9], [-4.6, 1], [3.75, 0.8], [-8.8, 0.9], [9.6, 0.95], [-11.4, 0.8]]) for (const [dx, dy, k] of [[0, 0.75, 1], [0.6, 0.3, 0.62], [-0.55, 0.25, 0.66], [0.2, -0.05, 0.42]]) leaves(g, l, x + dx * r, dy * r + 0.2, r * k * 0.8, { colours: ["#a83f7c", "#dd5c9c", "#ff86b8", "#ffc4dc"], seed: Math.round(x * 90 + dx * 10), many: 1.1, leaf: 0.12, blooms: ["#fff0f6"] });
      for (let x = -14; x < 14; x += 0.3) { const near = smooth(1, 2.6, Math.abs(x)) * (0.4 + noise(x * 0.9, 4) * 0.9); if (near > 0.3) for (let q = 0; q < 3; q++) leaves(g, l, x + rng.range(-0.15, 0.15), 0.6 - q * 0.2 * near, (0.26 - q * 0.05) * near, { colours: noise(x * 1.4, 9) > 0.45 ? ["#a83f7c", "#dd5c9c", "#ff86b8", "#ffc4dc"] : GREEN, seed: 700 + Math.round(x * 10) + q * 999, many: 0.4, leaf: 0.2 }); }
      const agave = (x: number, s: number) => { poly(g, [[x - 0.4 * s, 0.1], [x + 0.4 * s, 0.1], [x + 0.3 * s, -0.4], [x - 0.3 * s, -0.4]], fade(g, 0.1, -0.4, l.of("#e59a74", 0.9), l.of("#b56c56", 0.45))); for (let i = 0; i < 17; i++) { const a = 0.18 + (i / 16) * 2.78, n = s * (0.62 + 0.3 * Math.sin(a)); poly(g, [[x - 0.07 * s, 0.1], [x + 0.07 * s, 0.1], [x + Math.cos(a) * n + 0.02, 0.1 + Math.sin(a) * n]], l.of(["#5f9f8c", "#7fbf9c", "#a9dcb4"][i % 3], 0.5 + Math.cos(a) * l.from * 0.35 + 0.2)); } }; agave(2.55, 1.05); agave(-2.35, 0.8); agave(6.2, 1.2); agave(-6.6, 1.2);
      for (const x of [-3.05, 3.3]) lampPost(g, l, x, -0.35, 2.6, "#5a4a52", true);
    }) },
  ],
  floor: { back: -7.2, paint: under(paving(["#eab494", "#e3a888", "#f3c8a6", "#dd9e80"], 0.62, 0.62, [[-3, -6.6], [3.2, -6.6]]), -7, [[-3.6, 2], [3.7, 1.8], [-8.8, 2], [9.6, 2], [2.55, 1], [6.2, 1]], ["#ff86b8", "#ffc4dc", "#dd5c9c"]) },
  birds: { y: 7.2, z: -26 }, lamps: [[-2.6, 2.7, -2.6], [2.8, 2.7, -2.6]],
};

/* ------------------------------------------------------------------ Paris */
const CREAM = ["#f6e6cc", "#f0dcc4", "#faecd6", "#ead6c4", "#f3e0d0"], ZINC = ["#8fa0b8", "#9aa8bc", "#8495ae"];
const paris: Scene = {
  flats: [
    heaven([[-26, 3.6, 16, 101], [26, 3.8, 16, 102], [-48, 3.4, 15, 103], [49, 3.6, 15, 104], [-6.4, 6.6, 11, 105, 0.48], [9.8, 7.4, 8, 106, 0.42], [-2.4, 13.2, 4, 107, 0.26, 0.85]]),
    far((g, l) => {
      const mount = (x: number) => 1.5 + 2 * Math.exp(-(((x + 4.2) / 3.6) ** 2)) + 0.7 * Math.exp(-(((x - 18) / 8) ** 2)) + noise(x * 0.4, 6) * 0.4;
      hill(g, -37, 37, ridge(19, 1.8, 1.2, 9), -5, l.of("#8fa8c0", 0.8, 0.62));
      ironTower(g, l, 1.7, 1.2, 10.4, 0.16); whiteDomes(g, l, -4.2, mount(-4.2) - 0.1, 0.98, 0.18); greatDome(g, l, 13, 1.6, 1.1, 0.3, "#efdcc4", "#d8b45c");
      hill(g, -37, 37, mount, -5, l.of("#86b070", 0.7, 0.25)); woods(g, l, -37, 37, (x) => mount(x) + 0.1, 0.6, { colour: "#4f8a62", bright: "#a5cc6c", far: 0.24, size: 0.2, seed: 28, rows: 3 });
      const rng = createRng(88);
      for (let row = 0; row < 5; row++) for (let x = -37 + (row % 2) * 0.6; x < 37; ) { const w = rng.range(1.1, 1.6); front(g, l, { x, y: mount(x + 0.6) - 1.4 - row * 0.8 + rng.range(-0.1, 0.1), w, floors: 2, storey: 0.46, bays: 3, wall: rng.pick(CREAM), trim: "#fff8ec", seed: row * 900 + Math.round(x * 10), far: 0.24 - row * 0.03, roof: "mansard", cap: rng.pick(ZINC) }); x += w * 1.01; }
      drybrush(g, -37, 37, -4, 9, 2000, 85, 0.3);
    }),
    { z: -19.5, ...BACK, paint: (g, l) => {
      street(g, l, 3.1, -0.02, 3, (i, s) => ({ floors: 3, storey: 1.32, bays: 3, wall: pick(CREAM, i + (s > 0 ? 2 : 0)), trim: "#fffaf0", roof: "mansard", cap: pick(ZINC, i), balconies: true, shutters: i % 2 ? "#a9b8c0" : undefined, door: pick(["#4f6f8a", "#5f8a72"], i), far: 0.09, boxes: ["#ff7d92", "#ffffff"] }), 8, 510);
    } },
    { z: -12.6, ...MID, paint: stand(0.12, (g, l) => {
      street(g, l, 2.6, -0.12, 3.4, (i, s) => ({ floors: 4, storey: 1.42, bays: 3, wall: pick(CREAM, i * 2 + (s > 0 ? 1 : 0)), trim: "#fffaf0", roof: "mansard", cap: pick(ZINC, i + 1), balconies: true, shutters: i % 2 ? "#b4c0c4" : undefined, door: pick(["#4f6f8a", "#8a4a4c", "#4f7a64"], i + s), shop: i === 0 ? (s < 0 ? "#b8443f" : "#3f7a64") : i % 3 === 2 ? "#4f6f94" : undefined, ivy: i % 2 ? undefined : s, climber: "wisteria", boxes: ["#ff7d92", "#ffffff", "#e85d78"] }), 6, 610);
      for (const x of [-2.15, 2.15, -9, 9]) lampPost(g, l, x, -0.12, 2.5, "#3f5a54", true);
    }) },
    { z: -7, ...NEAR, paint: stand(0.36, (g, l) => {
      tree(g, l, -3.9, -0.2, 1.05, 5, ["#c76a92", "#e78fb0", "#ffb9cf", "#ffe3ea"], 0, ["#ffffff"]); tree(g, l, 8.2, -0.2, 1.1, 9, GREEN); tree(g, l, -10.4, -0.2, 1.1, 15, ["#c76a92", "#e78fb0", "#ffb9cf", "#ffe3ea"], 0, ["#ffffff"]);
      cafe(g, l, 3.1, -0.36, 1.02, "#d9524a"); cafe(g, l, 5.8, -0.36, 1.02, "#d9524a"); cafe(g, l, -6.6, -0.36, 1.02, "#4f8a72"); bicycle(g, l, -2.6, -0.36, 1, "#6fa5c4");
      for (const x of [-4.8, 4.5]) { poly(g, [[x - 0.32, 0.14], [x + 0.32, 0.14], [x + 0.24, -0.36], [x - 0.24, -0.36]], l.of("#d9e0dc", 0.8)); leaves(g, l, x, 0.42, 0.42, { colours: ["#5f6fae", "#8f8fd6", "#b8b0f0", "#e3dcff"], seed: 371 + Math.round(x), many: 0.9, leaf: 0.11 }); }
    }) },
  ],
  floor: { back: -22, paint: under(cobbles, -7, [[-3.9, 1.1], [8.2, 1.2], [-10.4, 1.2], [3.1, 1.7], [5.8, 1.7], [-6.6, 1.7]], ["#ffb9cf", "#ffe3ea", "#f5a0bc"]) }, smoke: [[-5.3, 7.7, -12.5]], birds: { y: 7.6, z: -25 }, lamps: [[-2.3, 2.6, -2.4], [2.4, 2.6, -2.4]],
};

export const CITIES = { london, "new-york": newYork, shanghai, berlin, "los-angeles": losAngeles, paris };
