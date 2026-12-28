/** Everything that can stand on a team's shelf, painted like the treats. Each is about 1 tall and centred on the origin. */
import { SphereGeometry, TorusGeometry, type Color, type Vector3 } from "three";
import type { SouvenirId } from "../../game/dojo";
import type { Tier } from "../../game/dojo/ladder";
import type { Track } from "../../game/rally/course";
import { blossom, scales, star, WOOD } from "./paintedItems";
import { ball, leaf, leafPaint, Painting, pillow, ramp, rope, shaped, turned } from "./paintKit";

const TAU = Math.PI * 2;
const gold = (p: Vector3, c: Color) => ramp(c, 0.5 + p.y * 1.1 + p.x * 0.25, "#c9781b", "#f2a92b", "#ffd75c", "#fff0a8");
const GOLD = { gloss: 1, glow: 0.25, brush: 0.6 };
const box = (w: number, h: number, d: number, round = 0.4) =>
  shaped(new SphereGeometry(1, 40, 24), (p) => { const sq = (v: number) => Math.sign(v) * Math.abs(v) ** round; p.set(sq(p.x) * w, sq(p.y) * h, sq(p.z) * d); });

/** A turned wooden foot with a gold plate. Its top is at y. */
function foot(g: Painting, y: number, wide = 0.27) {
  g.add(turned([[0, -0.17], [wide, -0.17], [wide * 1.02, -0.11], [wide * 0.86, -0.08], [wide * 0.8, -0.02], [wide * 0.62, 0], [0, 0]], 40, 30), WOOD, { gloss: 0.4 }, [0, y, 0]);
  return g.add(box(0.1, 0.035, 0.02), gold, GOLD, [0, y - 0.08, wide * 0.86]);
}
/** A scallop open to the viewer: ribs that fan out from the bottom. */
const scallop = (size: number) => pillow((u) => { const a = u * TAU, r = size * (0.88 + 0.12 * Math.abs(Math.cos(a * 4.5))) * (Math.cos(a) < -0.75 ? 0.82 : 1); return [Math.sin(a) * r, Math.cos(a) * r * 0.92]; }, size * 0.2, (p) => {
  const a = Math.atan2(p.x, p.y + size * 0.9);
  p.z += Math.cos(a * 17) * size * 0.05 - (p.x * p.x + p.y * p.y) * 0.28 / size;
}, 108, 16);

function acornCup() {
  const g = foot(new Painting(), -0.4);
  g.add(turned([[0.13, 0], [0.06, 0.04], [0.045, 0.08], [0.09, 0.12], [0, 0.13]], 32, 20), gold, GOLD, [0, -0.4, 0]);
  g.add(turned([[0, -0.32], [0.05, -0.29], [0.19, -0.18], [0.29, 0], [0.31, 0.14], [0.27, 0.24], [0, 0.25]], 48, 36), gold, GOLD, [0, 0, 0]);
  g.add(ball, "#8a4f2a", { line: 0.8 }, [0, 0.2, 0], [0, 0, 0], [0.33, 0.16, 0.33]);
  scales(g, 0.35, 0.18, 0.17, 6, "#b9722f", "#8a4a22", "#5f2f1a");
  g.add(rope([[0, 0.34, 0], [0.02, 0.42, 0], [0.08, 0.48, 0]], (u) => 0.035 - u * 0.012, 16, 10), WOOD);
  for (const k of [-1, 1]) g.add(rope([[k * 0.25, 0.1, 0], [k * 0.44, 0.13, 0], [k * 0.46, -0.05, 0], [k * 0.3, -0.13, 0], [k * 0.2, -0.17, 0]], () => 0.03, 30, 10), gold, GOLD);
  g.add(leaf(0.3, 0.2, { lobes: 3, curl: 0.3 }), leafPaint(0.3, "#a8481f", "#f0a037", "#ffd98a"), {}, [0.06, 0.41, 0.05], [0.2, 0.3, -1.15]);
  return g.done();
}
function beachCup() {
  const g = foot(new Painting(), -0.38);
  g.add(turned([[0.14, 0], [0.07, 0.04], [0.08, 0.1], [0, 0.12]], 32, 16), gold, GOLD, [0, -0.38, 0]);
  g.add(scallop(0.42), (p, c) => ramp(c, 0.25 + Math.hypot(p.x, p.y + 0.36) * 1.05 + Math.cos(Math.atan2(p.x, p.y + 0.378) * 17) * 0.1, "#d9811f", "#f7b338", "#ffdc68", "#fff3b8"), GOLD, [0, 0.12, 0], [-0.12, 0, 0]);
  for (const k of [-1, 1]) g.add(ball, gold, GOLD, [k * 0.12, -0.24, 0.02], [0, 0, k * 0.5], [0.13, 0.055, 0.06]);
  g.add(ball, (p, c) => ramp(c, 0.5 + p.y * 0.5, "#e7a9c4", "#fff1f4", "#ffffff"), { gloss: 1, glow: 0.4, brush: 0.2 }, [0, -0.13, 0.19], [0, 0, 0], 0.105);
  g.add(star(0.12, 0.035), (p, c) => ramp(c, 0.5 + p.y * 4, "#e0573f", "#ff9a6b"), {}, [0.24, -0.35, 0.2], [-0.5, 0.2, 0.3]);
  return g.done();
}
function electricCup() {
  const g = new Painting(), bolt: [number, number][] = [[0.1, 0.5], [-0.24, -0.02], [-0.04, -0.02], [-0.13, -0.44], [0.25, 0.12], [0.05, 0.12], [0.22, 0.5]];
  g.add(turned([[0, -0.17], [0.28, -0.17], [0.27, -0.09], [0.19, -0.05], [0.16, 0], [0, 0]], 6, 12), (p, c) => ramp(c, (p.y + 0.17) * 5, "#2c2163", "#5b43b8"), { gloss: 0.7 }, [0, -0.4, 0]);
  g.add(pillow((u) => { const at = u * bolt.length, i = Math.floor(at) % bolt.length, f = at - Math.floor(at), a = bolt[i], b = bolt[(i + 1) % bolt.length]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }, 0.1, undefined, 84, 10), (p, c) => ramp(c, 0.5 + p.y, "#f29a1d", "#ffd23f", "#fff6b0"), { gloss: 0.9, glow: 0.6, brush: 0.5 }, [0, 0.08, 0]);
  for (const [x, y, k, t] of [[-0.24, -0.3, 1, 0.35], [0.24, -0.31, 0.9, -0.4], [-0.1, -0.36, 0.7, 0.12], [0.13, -0.36, 0.62, -0.14]] as const)
    g.add(turned([[0, -0.16], [0.07, -0.1], [0.075, 0.06], [0, 0.2]], 6, 3), (p, c) => ramp(c, 0.45 + p.y * 2.4, "#5a4bd1", "#5fd7f2", "#e4ffff"), { gloss: 1, glow: 0.7, brush: 0.4 }, [x, y, 0.1], [0, 0, t], k);
  g.add(new TorusGeometry(0.4, 0.018, 8, 64), (p, c) => ramp(c, 0.5 + p.x, "#59d9ff", "#e8ffff"), { gloss: 0.6, glow: 0.8, line: 0.5 }, [0, 0.06, 0], [1.25, 0.25, 0]);
  return g.done();
}
export const CUPS: Record<Tier, () => ReturnType<Painting["done"]>> = { meadow: acornCup, sunset: beachCup, moonlit: electricCup };

const TYRE: Record<Track, [string, string]> = { wood: ["#4a2a1c", "#8a5230"], cove: ["#0d4a5c", "#1f8f98"], star: ["#33246e", "#7250c9"] };
/** First place on a track: a golden wheel with wings, and that track's own badge on the hub. */
export function raceWheel(track: Track) {
  const g = foot(new Painting(), -0.38, 0.24), y = 0.06, feather = pillow((u) => { const a = u * TAU; return [0.19 + Math.sin(a) * 0.19, Math.cos(a) * 0.055 * (1.2 - Math.sin(a) * 0.5)]; }, 0.025, (p) => { p.y += p.x * p.x * 0.5; }, 32, 6);
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) g.add(feather, (p, c) => ramp(c, p.x * 2.6, "#e9b04a", "#fff3cf", "#fffaf0"), { brush: 0.6 }, [k * 0.24, y + 0.13 - i * 0.075, -0.05 - i * 0.012], [0, k < 0 ? Math.PI : 0, 0.42 - i * 0.2], 1.05 - i * 0.16);
  g.add(ball, gold, GOLD, [0, -0.36, 0], [0, 0, 0], [0.12, 0.06, 0.08]);
  g.add(new TorusGeometry(0.29, 0.085, 18, 64), (p, c) => ramp(c, 0.5 + p.y * 1.4 + Math.sin(Math.atan2(p.x, p.y) * 22) * 0.09, ...TYRE[track]), { gloss: 0.3 }, [0, y, 0]);
  g.add(new TorusGeometry(0.215, 0.028, 12, 56), gold, GOLD, [0, y, 0.03]);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.add(rope([[Math.sin(a) * 0.05, Math.cos(a) * 0.05, 0], [Math.sin(a) * 0.13, Math.cos(a) * 0.13, 0.01], [Math.sin(a) * 0.21, Math.cos(a) * 0.21, 0.02]], () => 0.022, 12, 8), gold, GOLD, [0, y, 0.02]); }
  g.add(ball, gold, GOLD, [0, y, 0.04], [0, 0, 0], [0.125, 0.125, 0.05]);
  if (track === "wood") g.add(leaf(0.24, 0.18, { lobes: 3, curl: 0.05, fold: 0.1 }), leafPaint(0.24, "#b8431c", "#f59a2e", "#ffe0a0"), {}, [0, y - 0.12, 0.095]);
  if (track === "cove") g.add(scallop(0.115), (p, c) => ramp(c, 0.3 + (p.y + 0.1) * 3.4, "#f0788a", "#ffc3b8", "#fff2e4"), { gloss: 0.6 }, [0, y, 0.1]);
  if (track === "star") g.add(star(0.13, 0.035), (p, c) => ramp(c, 0.5 + p.y * 4, "#ff8ed0", "#fff0fa"), { gloss: 0.8, glow: 0.4 }, [0, y, 0.095]);
  return g.done();
}

/** The Acorn Cup among the souvenirs is the battle cup itself, so it has no second model. */
export type Keepsake = Exclude<SouvenirId, "cup">;
export const KEEPSAKES: Record<Keepsake, () => ReturnType<Painting["done"]>> = {
  /** Still warm. */
  tv() {
    const g = new Painting();
    g.add(box(0.44, 0.33, 0.24, 0.32), (p, c) => ramp(c, 0.5 + p.y * 1.2, "#a8472a", "#d9703a", "#f39a55"), { gloss: 0.5 }, [0, -0.05, 0]);
    g.add(box(0.29, 0.235, 0.05, 0.45), "#fbe6bd", {}, [-0.09, -0.04, 0.215]);
    g.add(box(0.245, 0.19, 0.05, 0.5), (p, c) => ramp(c, 0.5 + p.y * 2 + p.x * 0.6, "#2f8f93", "#6fe0d0", "#e2fff2"), { gloss: 1, glow: 0.7, brush: 0.4 }, [-0.09, -0.04, 0.24]);
    for (const x of [-0.17, -0.01]) g.add(ball, "#3a2f48", { line: 0 }, [x, -0.02, 0.29], [0, 0, 0], [0.022, 0.034, 0.012]);
    g.add(rope([[-0.13, -0.085, 0.295], [-0.09, -0.105, 0.3], [-0.05, -0.085, 0.295]], () => 0.009, 14, 8), "#3a2f48", { line: 0 });
    for (const y of [0.09, -0.03]) g.add(ball, gold, GOLD, [0.31, y, 0.215], [0, 0, 0], [0.045, 0.045, 0.035]);
    for (let i = 0; i < 3; i++) g.add(box(0.05, 0.009, 0.01), "#6d2c1c", { line: 0 }, [0.31, -0.14 - i * 0.04, 0.225]);
    for (const k of [-1, 1]) { g.add(rope([[k * 0.03, 0.26, 0], [k * 0.13, 0.42, 0], [k * 0.21, 0.55, 0]], () => 0.013, 14, 8), "#8d7a8f"); g.add(ball, gold, GOLD, [k * 0.21, 0.56, 0], [0, 0, 0], 0.034); g.add(rope([[k * 0.28, -0.34, 0.05], [k * 0.33, -0.47, 0.07]], () => 0.034, 10, 10), WOOD); }
    return g.done();
  },
  /** A cloud that agreed to be sat on. */
  cushion() {
    const g = new Painting(), puff = (p: Vector3, c: Color) => ramp(c, 0.55 + p.y * 0.5, "#7fa6e0", "#cfe4fb", "#ffffff");
    for (const [x, y, z, r] of [[0, -0.1, 0, 0.27], [-0.29, -0.13, 0.02, 0.2], [0.29, -0.13, 0.02, 0.21], [-0.15, 0.04, 0, 0.2], [0.14, 0.07, -0.02, 0.22], [0, -0.16, 0.13, 0.2], [-0.17, -0.17, 0.12, 0.16], [0.18, -0.17, 0.12, 0.16]]) g.add(ball, puff, { brush: 0.7 }, [x, y, z], [0, 0, 0], [r, r * 0.86, r * 0.9]);
    for (const x of [-0.08, 0.08]) g.add(ball, "#3a2f58", { line: 0 }, [x, -0.09, 0.325], [0, 0, 0], [0.018, 0.028, 0.01]);
    for (const x of [-0.15, 0.15]) g.add(ball, "#ffb1c4", { line: 0 }, [x, -0.135, 0.3], [0, x * 2, 0], [0.04, 0.022, 0.012]);
    return g.done(0.98);
  },
  /** Lights itself when it's dark enough to matter. */
  mushroom() {
    const g = new Painting();
    g.add(turned([[0, -0.46], [0.17, -0.45], [0.185, -0.36], [0.12, -0.2], [0.1, 0.02], [0.13, 0.08], [0, 0.09]], 36, 30), (p, c) => ramp(c, (p.y + 0.46) * 1.8, "#d9b98c", "#fff0cf", "#ffe3a0"), { glow: 0.6 });
    g.add(turned([[0.02, 0.03], [0.3, -0.01], [0.42, 0.03], [0.4, 0.17], [0.27, 0.33], [0.1, 0.41], [0, 0.42]], 52, 40), (p, c) => (p.y < 0.03 ? c.set("#ffd98a") : ramp(c, p.y * 2.3, "#d63b2a", "#f2603a", "#ffab5e")), { gloss: 0.8, glow: 0.55 });
    for (const [a, y, r] of [[0.1, 0.2, 0.07], [-0.75, 0.13, 0.05], [0.95, 0.12, 0.055], [-0.4, 0.31, 0.04], [0.65, 0.29, 0.038], [2.4, 0.2, 0.06], [3.7, 0.22, 0.05]]) { const w = Math.sqrt(Math.max(0, 1 - ((y - 0.03) / 0.42) ** 2)) * 0.405; g.add(ball, "#fff3cf", { glow: 0.8, line: 0.5 }, [Math.sin(a) * w, y, Math.cos(a) * w], [-y * 1.6, a, 0], [r, r, 0.018]); }
    g.add(rope([[0.15, -0.36, 0.1], [0.24, -0.25, 0.16], [0.23, -0.12, 0.19]], () => 0.01, 14, 8), "#8a5a3f"); g.add(ball, gold, GOLD, [0.23, -0.12, 0.19], [0, 0, 0], 0.028);
    for (const [x, k] of [[-0.24, 0.8], [-0.17, 0.6]]) g.add(leaf(0.22, 0.09, { curl: 0.2 }), leafPaint(0.22, "#3f7d3c", "#9cc653", "#d9e79a"), {}, [x, -0.46, 0.08], [0, 0, k * 0.4], k);
    return g.done();
  },
  flower() {
    const g = new Painting();
    g.add(turned([[0, -0.48], [0.18, -0.48], [0.25, -0.2], [0.27, -0.17], [0.3, -0.17], [0.31, -0.08], [0.25, -0.07], [0, -0.1]], 40, 36), (p, c) => (p.y > -0.36 && p.y < -0.29 ? c.set("#ffe7bf") : ramp(c, (p.y + 0.48) * 2.2, "#a24c2c", "#cf7343", "#ec9d68")), { gloss: 0.25 });
    for (const [x, y, z, k, p1, p2] of [[0, 0.3, 0.05, 0.42, "#fff3f7", "#ff7fae"], [-0.24, 0.14, 0.08, 0.33, "#fff6e0", "#ffb35c"], [0.25, 0.12, 0.1, 0.34, "#f3ecff", "#a884ea"]] as const) {
      g.add(rope([[x * 0.2, -0.1, 0], [x * 0.6, y * 0.4, z * 0.4], [x, y, z - 0.02]], () => 0.017, 18, 8), "#5d8f3e"); g.put(blossom(p1, p2), [x, y, z], [-0.15, x * 0.8, x], k);
    }
    for (const [x, t] of [[-0.12, 0.9], [0.13, -0.85], [0.02, -0.2]]) g.add(leaf(0.32, 0.15, { curl: 0.3 }), leafPaint(0.32, "#3f7d3c", "#9cc653", "#d9e79a"), {}, [x * 0.6, -0.09, 0.08], [0.5, 0, t]);
    return g.done();
  },
  /** Too good to stand on, so it leans against the wall. */
  rug() {
    const g = new Painting();
    g.add(star(0.5, 0.05, 1), (p, c) => { const r = Math.hypot(p.x, p.y); return c.set(r > 0.33 ? "#e8892c" : r > 0.25 ? "#fff0c4" : r > 0.14 ? "#f7b740" : "#ffe08a"); }, { brush: 1.6 }, [0, 0, 0], [-0.16, 0, 0]);
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) g.add(rope([[k * (0.27 + i * 0.03), -0.37 + i * 0.035, 0.07], [k * (0.3 + i * 0.035), -0.45 + i * 0.03, 0.09]], () => 0.014, 8, 8), "#ffe08a");
    return g.done();
  },
};
