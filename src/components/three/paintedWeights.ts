/** What a Finiboo lifts, out of the same storybook as its treats. Dumbbells and the bar lie along x with their middles at the origin; the kettlebell hangs from its handle. */
import { type Color, CylinderGeometry, type Group, TorusGeometry, type Vector3 } from "three";
import { ball, bead, leaf, leafPaint, Painting, ramp, rope, shaped, turned, type V3 } from "./paintKit";
import { blossom, scales, star, WOOD } from "./paintedItems";

const TAU = Math.PI * 2, ALONG: V3 = [0, 0, Math.PI / 2];
const GOLD = (p: Vector3, c: Color) => ramp(c, 0.5 + p.y * 1.5, "#d98a1f", "#ffc94a", "#ffe58f");
const tuft = (g: Painting, x: number, y: number, z: number, r: number) => g.add(ball, (p, c) => ramp(c, p.y * 0.5 + 0.5, "#4d7a34", "#86ad45", "#bfd46a"), { brush: 1.6, line: 0 }, [x, y, z], [0, 0, 0.3], [r, r * 0.75, r]);
/** String wound round something that lies along x. */
const wound = (g: Painting, from: number, to: number, r: number, thick: number, ...tones: string[]) => {
  const n = Math.round((to - from) / (thick * 1.75));
  for (let i = 0; i < n; i++) g.add(new TorusGeometry(r, thick, 6, 14), (p, c) => ramp(c, 0.5 + p.y / r / 2, ...tones), { line: 0.7 }, [from + ((i + 0.5) / n) * (to - from), 0, 0], [0.12, Math.PI / 2, 0]);
};
function toadstool() {
  const m = new Painting().add(turned([[0, -0.05], [0.026, -0.03], [0.02, 0.06], [0.024, 0.11], [0, 0.12]], 14, 12), "#fff1d6")
    .add(turned([[0, 0.085], [0.05, 0.08], [0.082, 0.095], [0.075, 0.14], [0.04, 0.175], [0, 0.185]], 22, 16), (p, c) => ramp(c, (p.y - 0.08) * 9, "#f6d9b4", "#e4573d", "#f0744a"), { gloss: 0.7 });
  for (const [a, h] of [[0.2, 0.135], [1.7, 0.14], [3.3, 0.135], [4.9, 0.14], [0.9, 0.168]]) m.add(bead, "#fff6e2", { brush: 0 }, [Math.sin(a) * (h > 0.15 ? 0.045 : 0.074), h, Math.cos(a) * (h > 0.15 ? 0.045 : 0.074)], [0, a, 0], 0.011);
  return m;
}

/** Two fat acorns on a grip wound with string. 1 long. `side` turns the leaf, so a pair matches. */
export function dumbbell(side: 1 | -1 = 1): Group {
  const g = new Painting(), nut = new Painting();
  nut.add(turned([[0, -0.5], [0.03, -0.47], [0.1, -0.42], [0.28, -0.29], [0.37, -0.08], [0.35, 0.12], [0, 0.14]], 28, 18), (p, c) => ramp(c, (p.y + 0.5) / 0.6 + Math.sin(Math.atan2(p.x, p.z) * 11) * 0.05, "#8c4b22", "#c87a30", "#eba94c", "#d98f3b"), { gloss: 0.9, glow: 0.12 });
  nut.add(turned([[0, 0.04], [0.34, 0.03], [0.42, 0.075], [0.4, 0.2], [0.26, 0.335], [0, 0.385]], 24, 12), "#5e3a24");
  scales(nut, 0.415, 0.085, 0.285, 5, "#caa06a", "#9a6a40", "#6e4529");
  nut.add(new TorusGeometry(0.405, 0.036, 8, 30), GOLD, { gloss: 0.9 }, [0, 0.05, 0], [Math.PI / 2, 0, 0]);
  for (const k of [-1, 1]) g.put(nut, [k * 0.44, 0, 0], [0, 0, (k * Math.PI) / 2], 0.66);
  g.add(new CylinderGeometry(0.066, 0.066, 0.5, 16), WOOD, {}, [0, 0, 0], ALONG);
  wound(g, -0.19, 0.19, 0.07, 0.019, "#a8462f", "#e0624a", "#f59a72");
  for (const [turn, tones] of [[-0.5, ["#5c8c3c", "#b9c653", "#e6e59c"]], [0.45, ["#d9702b", "#f3b13f", "#ffdf8c"]]] as const) g.add(leaf(0.3, 0.2, { lobes: 4, curl: 0.35, fold: 0.25 }), leafPaint(0.3, tones[0], tones[1], tones[2]), {}, [side * 0.27, 0.13, 0.08], [0.3, 0.2, turn * side]);
  return g.done(1, 0.012);
}

/** A round piece of the night sky, with a rope to pick it up by. 1 tall. The handle is at the top: see KETTLE_GRIP. */
export const KETTLE_GRIP = 0.4;
export function kettlebell(): Group {
  const g = new Painting(), R = 0.4;
  g.add(shaped(ball, (p) => { p.multiplyScalar(R); p.y = Math.max(p.y * 0.95, -0.335); }), (p, c) => ramp(c, (p.y + 0.34) / 0.72 + Math.sin(p.x * 9 + p.z * 6) * 0.05, "#e58bb0", "#8d62c9", "#4a4bb0", "#2b3a86"), { gloss: 0.8, glow: 0.25, brush: 0.9 }, [0, -0.12, 0]);
  g.add(turned([[0, -0.03], [0.225, -0.03], [0.245, 0], [0.24, 0.05], [0, 0.06]], 32, 10), (p, c) => ramp(c, 0.5 + Math.sin(p.x * 22 + p.z * 17) * 0.3, "#7f7a94", "#aaa4bb", "#c9c2d2"), { brush: 1.6 }, [0, -0.47, 0]);
  const small = star(0.05, 0.012);
  // Stars, small and far away, with a few that are nearer.
  for (let i = 0; i < 46; i++) {
    const u = (i + 0.5) / 46, y = -0.55 + u * 1.45, r = Math.sqrt(1 - Math.min(1, y * y)), a = i * 2.39996, near = i % 6 === 0;
    const at: V3 = [Math.sin(a) * r * R, y * R * 0.95 - 0.12, Math.cos(a) * r * R];
    if (Math.abs(at[0]) < 0.21 && at[2] > 0 && Math.abs(at[1] + 0.1) < 0.21) continue; // the moon is here
    if (near) g.add(small, "#ffe07a", { glow: 0.6, line: 0.5 }, at, [-Math.asin(y), a, 0, ] as V3); else g.add(bead, "#fff3cf", { glow: 0.8, brush: 0, line: 0 }, at, [0, 0, 0], 0.007 + (i % 4) * 0.003);
  }
  // A crescent, asleep on its back.
  const crescent = rope(Array.from({ length: 15 }, (_, i): V3 => { const a = -2.15 + (i / 14) * 4.3, x = Math.sin(a) * 0.112, y = -Math.cos(a) * 0.112; return [x, y, Math.sqrt(R * R - x * x - y * y) - R]; }), (u) => 0.052 * Math.sin(Math.PI * (0.03 + u * 0.94)) ** 0.8, 44, 12);
  g.add(crescent, GOLD, { gloss: 0.6, glow: 0.4 }, [0, -0.1, R + 0.004], [0, 0, -0.55], [1, 1, 0.8]);
  g.add(star(0.046, 0.016), GOLD, { gloss: 0.4 }, [0.05, -0.045, R - 0.004], [-0.1, 0.05, 0.2]);
  // The rope, twisted from two, and a knot at each foot of it.
  const loop = (u: number): V3 => { const a = Math.PI * (1.16 - u * 1.32); return [Math.cos(a) * 0.215, 0.28 + Math.sin(a) * 0.2, 0]; };
  for (const k of [0, Math.PI]) g.add(rope(Array.from({ length: 40 }, (_, i): V3 => { const u = i / 39, [x, y] = loop(u), a = Math.PI * (1.16 - u * 1.32), t = u * TAU * 4.5 + k; return [x + Math.cos(a) * Math.cos(t) * 0.032, y + Math.sin(a) * Math.cos(t) * 0.032, Math.sin(t) * 0.032]; }), () => 0.042, 110, 9), (p, c) => ramp(c, 0.5 + p.z * 5, "#b98049", "#e2b173", "#f6d9a4"), { line: 0.9 });
  for (const k of [-1, 1]) g.add(new TorusGeometry(0.066, 0.036, 9, 22), GOLD, { gloss: 0.9 }, [k * 0.19, 0.205, 0], [Math.PI / 2, k * -0.35, 0]);
  return g.done(1, 0.01);
}

/** A slice of a log, lying along x: bark round the outside, rings on both faces. */
const slice = (r: number, wide: number, seed: number, bark: string[], face: string[]) => {
  const bumpy = (a: number) => 1 + 0.028 * Math.sin(a * 7 + seed) + 0.018 * Math.sin(a * 13 + seed * 2);
  return new Painting().add(shaped(turned([[0, -wide / 2], [r * 0.5, -wide / 2], [r * 0.9, -wide / 2], [r, -wide * 0.36], [r * 1.01, 0], [r, wide * 0.36], [r * 0.9, wide / 2], [r * 0.5, wide / 2], [0, wide / 2]], 44, 34), (p) => { const k = bumpy(Math.atan2(p.x, p.z)); p.x *= k; p.z *= k; }), (p, c) => {
    const a = Math.atan2(p.x, p.z), far = Math.hypot(p.x, p.z) / (r * bumpy(a));
    return far > 0.9 ? ramp(c, 0.5 + 0.35 * Math.sin(a * 17 + Math.sin(p.y * 40) * 1.4) + 0.2 * Math.sin(a * 7), ...bark) : ramp(c, 0.5 + 0.5 * Math.sin(far * 26 + Math.sin(a * 3 + seed) * 0.7), ...face);
  }, { brush: 1.3 });
};
/** A birch pole with two slices of a very old log on each end, and what has moved in on them. The log is 0.23 round and it is 1.9 long. */
export function barbell(): Group {
  const g = new Painting();
  g.add(new CylinderGeometry(0.031, 0.031, 1.84, 14, 60), (p, c) => { const at = p.y * 21, mark = Math.sin(at) + Math.sin(at * 2.7 + Math.atan2(p.x, p.z) * 1.3); return mark > 1.25 ? c.set("#5a4a44") : ramp(c, 0.5 + Math.sin(at * 0.6) * 0.4, "#e9dcc6", "#fbf4e4"); }, { line: 0.9 }, [0, 0, 0], ALONG);
  const oak = slice(0.225, 0.15, 1, ["#5b3a26", "#8c5a34", "#b98049"], ["#d39a58", "#f3cf90"]), plum = slice(0.16, 0.11, 4, ["#74352f", "#a4503f", "#cf7a55"], ["#eaa06a", "#ffd7a4"]);
  for (const k of [-1, 1]) {
    wound(g, k > 0 ? 0.2 : -0.42, k > 0 ? 0.42 : -0.2, 0.034, 0.011, "#a8462f", "#e0624a", "#f59a72");
    g.put(oak, [k * 0.74, 0, 0], [k * 0.7, 0, Math.PI / 2]).put(plum, [k * 0.873, 0, 0], [0.4, 0, Math.PI / 2]);
    g.add(new TorusGeometry(0.05, 0.024, 10, 26), GOLD, { gloss: 0.9 }, [k * 0.648, 0, 0], [0, Math.PI / 2, 0]).add(ball, GOLD, { gloss: 0.9 }, [k * 0.94, 0, 0], [0, 0, 0], [0.03, 0.058, 0.058]);
    // Moss along the top of it.
    for (let i = 0; i < 11; i++) { const a = -0.55 + ((i * 0.37) % 1) * 1.25, x = k * (0.74 + (((i * 0.61) % 1) - 0.5) * 0.12); tuft(g, x, Math.cos(a) * 0.222, Math.sin(a) * 0.222, 0.026 + (i % 4) * 0.007); }
  }
  g.put(toadstool(), [-0.72, 0.235, 0.05], [0.25, 0, 0.2], 0.72).put(toadstool(), [-0.8, 0.215, 0.09], [0.45, 0, 0.5], 0.46);
  g.put(blossom(), [0.71, 0.2, 0.135], [-0.45, 0.15, 0.2], 0.15).put(blossom("#ffe9ee", "#ee8fa6"), [0.79, 0.165, 0.17], [-0.3, 0.3, 0.5], 0.11);
  g.add(leaf(0.15, 0.09, { curl: 0.4 }), leafPaint(0.15, "#3f7d3c", "#9cc653", "#d9e79a"), {}, [0.76, 0.225, 0.03], [-0.2, 0.3, -0.5]);
  return g.done(1.9, 0.0075);
}
