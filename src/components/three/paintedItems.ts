/** The treats, painted like things from a storybook kitchen. Each is about 1 tall and centred on the origin. */
import { CylinderGeometry, SphereGeometry, TorusGeometry, type Vector3 } from "three";
import { ball, bead, leaf, leafPaint, Painting, pillow, ramp, rope, runny, shaped, turned, widthAt } from "./paintKit";

const TAU = Math.PI * 2;
/** Five round petals and a yolk, about 1 across, facing the viewer. */
function blossom(petal = "#fff8ec", blush = "#f7b9bd") {
  const g = new Painting(), one = pillow((u) => [Math.sin(u * TAU) * 0.2, 0.3 - Math.cos(u * TAU) * 0.22], 0.035, (p) => { p.z += p.y * p.y * 0.5; }, 20, 6);
  for (let i = 0; i < 5; i++) g.add(one, (p, c) => ramp(c, p.y * 2.4, blush, petal, petal), { brush: 0.5 }, [0, 0, i * 0.004], [0, 0, (i / 5) * TAU]);
  return g.add(ball, (p, c) => ramp(c, p.y * 0.5 + 0.5, "#e58a25", "#ffd34a"), {}, [0, 0, 0.05], [0, 0, 0], [0.12, 0.12, 0.08]);
}
/** A chamomile flower: many thin petals round a fat yolk, about 1 across. */
function daisy(petals = 11) {
  const g = new Painting(), one = pillow((u) => [Math.sin(u * TAU) * 0.095, 0.3 - Math.cos(u * TAU) * 0.2], 0.028, (p) => { p.z -= p.y * p.y * 0.35; }, 14, 4);
  for (let i = 0; i < petals; i++) g.add(one, (p, c) => ramp(c, p.y * 2.2, "#e9d9c0", "#fffaf0", "#fffaf0"), { brush: 0.4, line: 0.8 }, [0, 0, (i % 2) * 0.02], [0, 0, (i / petals) * TAU]);
  return g.add(ball, (p, c) => ramp(c, p.y * 0.5 + 0.5, "#dd8420", "#ffcf3f"), {}, [0, 0, 0.05], [0, 0, 0], [0.15, 0.15, 0.12]);
}
/** A curl of steam, thin at both ends. */
const steam = (g: Painting, x: number, y: number, z: number, k: number) =>
  g.add(rope([[x, y, z], [x + 0.07 * k, y + 0.1 * k, z], [x - 0.03 * k, y + 0.2 * k, z], [x + 0.05 * k, y + 0.31 * k, z], [x + 0.1 * k, y + 0.29 * k, z]], (u) => 0.034 * k * Math.sin(Math.PI * (0.1 + u * 0.82)), 26, 10), "#fffaf0", { brush: 0.3, line: 0.7 });
/** A star with soft points, `size` from its middle to a tip. */
const star = (size: number, thick: number, soft = 1.3) => pillow((u) => { const a = u * TAU, r = size * (0.55 + 0.45 * ((Math.cos(a * 5) + 1) / 2) ** soft); return [Math.sin(a) * r, Math.cos(a) * r]; }, thick, undefined, 60, 8);
/** Rows of overlapping scales on a dome, like the cap of an acorn. */
function scales(g: Painting, wide: number, low: number, tall: number, rows = 6, ...tones: string[]) {
  for (let row = 0; row < rows; row++) {
    const u = row / rows, r = wide * Math.cos(u * 1.4), y = low + tall * Math.sin(u * 1.5), n = 22, w = r * 0.165;
    for (let i = 0; i < n; i++) { const a = ((i + (row % 2) / 2) / n) * TAU; g.add(bead, (p, c) => ramp(c, 0.5 - p.y * 0.5, ...tones), { brush: 0.6, line: 0.7 }, [Math.sin(a) * r, y, Math.cos(a) * r], [-u * 1.25, a, 0], [w, 0.068, 0.028]); }
  }
}
const WOOD = (p: Vector3, c: Parameters<typeof ramp>[0]) => ramp(c, 0.5 + Math.sin(p.y * 26 + p.x * 30) * 0.25, "#8a4f2a", "#b97a43", "#d8a263");
const GREEN = ["#3f7d3c", "#9cc653", "#d9e79a"] as const;

export const paintedItems = {
  /** A fat wild strawberry with a flower and a small one still on its way. */
  berry() {
    const g = new Painting();
    const fruit = (seeds: number, ...reds: string[]) => {
      const f = new Painting(), prof: [number, number][] = [[0, -0.5], [0.13, -0.46], [0.29, -0.29], [0.41, -0.05], [0.445, 0.13], [0.37, 0.28], [0.18, 0.345], [0, 0.33]], wide = widthAt(prof);
      f.add(turned(prof, 56, 40), (p, c) => ramp(c, (p.y + 0.5) / 0.86 + Math.sin(p.x * 9 + p.z * 5) * 0.04, ...reds), { gloss: 0.9, glow: 0.35 });
      for (let row = 0; row < seeds; row++) {
        const y = -0.36 + row * (0.56 / (seeds - 1)), r = wide(y), n = Math.max(5, Math.round(r * 21));
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + row * 2.4;
          f.add(bead, "#a3172b", { brush: 0, line: 0 }, [Math.sin(a) * (r - 0.004), y, Math.cos(a) * (r - 0.004)], [0, a, 0], [0.026, 0.038, 0.01]);
          f.add(bead, "#ffd97a", { gloss: 0.4, line: 0 }, [Math.sin(a) * (r + 0.004), y - 0.004, Math.cos(a) * (r + 0.004)], [0, a, 0], [0.014, 0.025, 0.012]);
        }
      }
      for (let i = 0; i < 7; i++) {
        const long = i % 2 ? 0.4 : 0.5;
        f.add(leaf(long, 0.22, { curl: -0.14 - (i % 3) * 0.05, fold: -0.2 }), leafPaint(long, ...GREEN), {}, [0, 0.36, 0], [Math.PI / 2, 0, (i / 7) * TAU]);
      }
      return f;
    };
    g.put(fruit(7, "#c0142f", "#e52a3b", "#f2493f", "#ffb08a"), [-0.08, -0.06, 0], [0, 0, 0.1], 0.92);
    g.add(rope([[-0.11, 0.24, 0], [-0.07, 0.4, 0], [0.08, 0.5, 0.02], [0.27, 0.46, 0.06], [0.37, 0.27, 0.13]], (u) => 0.03 - u * 0.012), (p, c) => ramp(c, p.x * 2, "#5d8f3e", "#a4b956"));
    g.put(fruit(5, "#f0705c", "#f9b48a", "#eee2a4", "#c8d98a"), [0.4, 0.17, 0.13], [0.1, 0.3, 0.14], 0.33);
    g.add(leaf(0.4, 0.26, { curl: 0.4 }), leafPaint(0.4, ...GREEN), {}, [0.04, 0.47, 0], [-0.5, 0.3, 1.15]);
    g.put(blossom(), [-0.3, 0.33, 0.27], [-0.35, -0.35, 0.2], 0.4);
    return g.done();
  },
  /** A hand-thrown pot, too full, with the dipper laid across it. */
  honey() {
    const g = new Painting(), pot: [number, number][] = [[0, -0.5], [0.24, -0.5], [0.33, -0.45], [0.44, -0.24], [0.445, -0.04], [0.36, 0.11], [0.29, 0.17], [0.305, 0.225], [0.35, 0.255]], wide = widthAt(pot);
    const gold = "#ffbe2e", deep = "#e88a12";
    g.add(turned([...pot, [0.33, 0.27], [0.29, 0.25], [0, 0.2]], 40, 72), (p, c) => {
      // Bare clay at the foot, a cream glaze, and two blue bands.
      const y = p.y;
      return y < -0.37 ? c.set("#b4683f") : y > -0.2 && y < -0.15 ? c.set("#5b93a8") : y > -0.27 && y < -0.245 ? c.set("#5b93a8") : ramp(c, (p.y + 0.4) * 1.5, "#e9c795", "#f8e6c0", "#fbeed0");
    }, { gloss: 0.7 });
    // Honey, up to the brim and over it.
    const drops: [number, number, number][] = [[0.25, 0.4, 0.05], [-1.2, 0.27, 0.052], [1.05, 0.25, 0.044], [1.75, 0.38, 0.05], [2.9, 0.24, 0.054], [3.7, 0.36, 0.047], [4.5, 0.2, 0.05]];
    const shade = (p: { y: number }, c: Parameters<typeof ramp>[0]) => ramp(c, (p.y + 0.2) * 2, deep, gold, "#ffd257"), wet = { gloss: 1, glow: 0.9, brush: 0.35 };
    const reach = (a: number) => 0.085 + drops.reduce((m, [at]) => m + 0.04 * Math.exp(-(((((a - at + Math.PI * 3) % TAU) - Math.PI) / 0.2) ** 2)), 0);
    g.add(runny((y) => (y > 0.2 ? 0.335 : Math.max(wide(y), 0.3)), 0.285, reach, 0.045, 96, 14), shade, wet);
    for (const [a, long, r] of drops) {
      const path = [0, 0.25, 0.5, 0.75, 1].map((u) => { const y = 0.24 - u * long, out = Math.max(wide(y), 0.335 - u * 0.1) + 0.012; return [Math.sin(a) * out, y, Math.cos(a) * out] as [number, number, number]; });
      g.add(rope(path, (u) => r * (1.1 - 0.45 * Math.sin(Math.min(1, u / 0.7) * Math.PI) + 0.12 * u) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 0.84) / 0.16) ** 2)), 30, 12), shade, wet);
    }
    g.add(ball, (p, c) => ramp(c, p.x * 0.4 + 0.5, deep, gold, "#ffe07a"), { gloss: 1, glow: 0.8, brush: 0.4 }, [0, 0.265, 0], [0, 0, 0], [0.355, 0.055, 0.355]);
    // The dipper: ridged head in the honey, handle up over the edge.
    const d = new Painting(), wood = (p: { y: number; x: number }, c: Parameters<typeof ramp>[0]) => ramp(c, 0.5 + Math.sin(p.y * 26 + p.x * 30) * 0.25 + p.y * 0.3, "#8a4f2a", "#b97a43", "#d8a263");
    d.add(turned([[0, -0.04], [0.032, 0], [0.026, 0.16], [0.03, 0.34], [0.046, 0.4], [0.03, 0.455], [0, 0.465]], 16, 30), wood);
    for (let i = 0; i < 5; i++) { const r = [0.075, 0.12, 0.135, 0.12, 0.08][i]; d.add(ball, i > 2 ? wood : (p, c) => ramp(c, p.y * 0.5 + 0.5, deep, gold), i > 2 ? {} : { gloss: 1, glow: 0.8 }, [0, -0.2 + i * 0.05, 0], [0, 0, 0], [r, 0.024, r]); }
    d.add(ball, deep, { glow: 0.7, gloss: 0.8 }, [0, -0.11, 0], [0, 0, 0], [0.075, 0.13, 0.075]);
    g.put(d, [0.02, 0.41, 0.04], [0.18, 0, -0.72], 0.92);
    g.add(rope([[-0.09, 0.36, 0.09], [-0.1, 0.31, 0.1], [-0.1, 0.25, 0.1]], (u) => 0.045 + Math.abs(u - 0.4) * 0.05, 14, 10), gold, { gloss: 1, glow: 0.9, brush: 0.3 });
    // String round the neck, with a clover flower tucked under it.
    for (const y of [0.115, 0.14]) g.add(new TorusGeometry(wide(y) + 0.008, 0.013, 6, 56), "#a9764a", {}, [0, y, 0], [Math.PI / 2, 0, 0]);
    g.add(leaf(0.24, 0.13, { curl: 0.4 }), leafPaint(0.24, ...GREEN), {}, [-0.2, 0.07, 0.385], [0.1, -0.5, 2.1]);
    g.put(blossom("#ffe9ee", "#ee8fa6"), [-0.21, 0.06, 0.4], [-0.15, -0.45, 0.3], 0.3);
    return g.done();
  },
  /** An acorn from an old forest: moss on its cap, and already growing. */
  acorn() {
    const g = new Painting();
    g.add(turned([[0, -0.53], [0.025, -0.5], [0.09, -0.44], [0.26, -0.31], [0.36, -0.08], [0.35, 0.12], [0, 0.14]], 56, 40), (p, c) => ramp(c, (p.y + 0.5) / 0.6 + Math.sin(Math.atan2(p.x, p.z) * 11) * 0.05, "#8c4b22", "#c87a30", "#eba94c", "#d98f3b"), { gloss: 0.9, glow: 0.12 });
    g.add(turned([[0, 0.04], [0.34, 0.03], [0.42, 0.075], [0.4, 0.2], [0.26, 0.335], [0, 0.385]], 48, 30), "#5e3a24");
    scales(g, 0.415, 0.085, 0.285, 6, "#caa06a", "#9a6a40", "#6e4529");
    // Moss, thick on one shoulder.
    const tufts = [[-0.24, 0.3, 0.1, 0.09], [-0.15, 0.345, 0.17, 0.085], [-0.1, 0.375, 0.04, 0.1], [-0.31, 0.225, 0.19, 0.07], [-0.03, 0.365, 0.15, 0.07], [-0.21, 0.26, 0.26, 0.06], [-0.2, 0.33, -0.08, 0.1], [0.05, 0.38, -0.08, 0.08], [-0.33, 0.22, -0.02, 0.07], [-0.27, 0.27, 0.0, 0.11], [-0.13, 0.32, 0.24, 0.07], [-0.36, 0.16, 0.1, 0.055], [0.02, 0.33, 0.24, 0.045]];
    for (const [x, y, z, r] of tufts) g.add(ball, (p, c) => ramp(c, p.y * 0.5 + 0.5, "#4d7a34", "#86ad45", "#bfd46a"), { brush: 1.6, line: 0 }, [x, y + 0.012, z], [0, 0, 0.3], [r, r * 0.75, r]);
    // Two toadstools have moved in.
    for (const [x, y, z, k, lean] of [[-0.23, 0.33, 0.2, 1, 0.3], [-0.33, 0.25, 0.23, 0.62, 0.55]] as const) {
      const m = new Painting().add(turned([[0, -0.05], [0.026, -0.03], [0.02, 0.06], [0.024, 0.11], [0, 0.12]], 14, 14), "#fff1d6")
        .add(turned([[0, 0.085], [0.05, 0.08], [0.082, 0.095], [0.075, 0.14], [0.04, 0.175], [0, 0.185]], 24, 20), (p, c) => ramp(c, (p.y - 0.08) * 9, "#f6d9b4", "#e4573d", "#f0744a"), { gloss: 0.7 });
      for (const [a, h] of [[0.2, 0.135], [1.7, 0.14], [3.3, 0.135], [4.9, 0.14], [0.9, 0.168]]) m.add(bead, "#fff6e2", { brush: 0 }, [Math.sin(a) * (h > 0.15 ? 0.045 : 0.074), h, Math.cos(a) * (h > 0.15 ? 0.045 : 0.074)], [0, a, 0], 0.011);
      g.put(m, [x, y, z], [0.15, 0, lean], k * 1.15);
    }
    g.add(rope([[0, 0.34, 0], [0.01, 0.43, 0], [0.06, 0.51, 0]], (u) => 0.042 - u * 0.014), "#7a4c2c");
    // One leaf still green, one turned.
    g.add(leaf(0.46, 0.32, { lobes: 4, curl: 0.4, fold: 0.25 }), leafPaint(0.46, "#5c8c3c", "#b9c653", "#e6e59c"), {}, [0.05, 0.47, 0.01], [-0.4, 0.2, -1.5]);
    g.add(leaf(0.34, 0.24, { lobes: 4, curl: 0.35, fold: 0.25 }), leafPaint(0.34, "#d9702b", "#f3b13f", "#ffdf8c"), {}, [0.05, 0.49, 0.02], [-0.3, -0.2, -0.75]);
    return g.done();
  },
  /** Sunset in a round bottle. It has just popped its cork. */
  fizzy_pop() {
    const g = new Painting(), glass: [number, number][] = [[0, -0.5], [0.2, -0.5], [0.33, -0.43], [0.405, -0.24], [0.37, -0.05], [0.24, 0.08], [0.135, 0.15], [0.115, 0.25], [0.12, 0.31]], wide = widthAt(glass);
    g.add(turned([...glass, [0.06, 0.32], [0, 0.31]], 40, 72), (p, c) => {
      const y = p.y;
      // Thick glass at the foot, then drink, a bright line on top of it, and pale glass above.
      return p.y < -0.455 ? c.set("#8fd0cf") : y < 0.03 ? ramp(c, (y + 0.45) / 0.48, "#7a3fa8", "#e0468c", "#ff7a5c", "#ffb64a") : y < 0.055 ? c.set("#fff0b8") : ramp(c, (y - 0.05) * 5, "#a9dcd6", "#d5f2ea");
    }, { gloss: 1, glow: 0.75, brush: 0.55 });
    g.add(new TorusGeometry(0.122, 0.03, 12, 40), "#bfe9e1", { gloss: 1 }, [0, 0.285, 0], [Math.PI / 2, 0, 0]);
    // Bubbles pressed against the glass, bigger as they rise.
    const golden = 2.39996;
    for (let i = 0; i < 34; i++) { const u = i / 34, y = -0.4 + u * 0.4, a = i * golden, r = wide(y) - 0.004, s = 0.011 + u * 0.019 + (i % 4 === 0 ? 0.012 : 0); g.add(bead, (p, c) => ramp(c, p.y * 0.5 + 0.5, "#ff9f6a", "#ffe9b8"), { gloss: 1, glow: 0.8, brush: 0, line: 0.35 }, [Math.sin(a) * r, y, Math.cos(a) * r], [0, a, 0], [s, s, s * 0.5]); }
    // Foam boiling over the lip.
    const reach = (a: number) => 0.05 + 0.13 * Math.max(0, Math.cos(a - 0.5)) ** 3 + 0.09 * Math.max(0, Math.cos(a + 2.1)) ** 4;
    g.add(runny(() => 0.145, 0.33, reach, 0.04, 80, 16), (p, c) => ramp(c, (p.y - 0.12) * 5, "#ffd9b0", "#fff6e4"), { brush: 0.5, glow: 0.2 });
    for (const [x, y, z, r] of [[-0.07, 0.35, 0.06, 0.088], [0.07, 0.355, 0.05, 0.08], [0, 0.4, 0, 0.09], [0.04, 0.35, -0.08, 0.085], [-0.08, 0.36, -0.05, 0.08], [0.1, 0.27, 0.13, 0.05], [0.05, 0.23, 0.155, 0.045]]) g.add(ball, (p, c) => ramp(c, p.y * 0.5 + 0.5, "#ffe0bd", "#fffaf0"), { brush: 0.5 }, [x, y, z], [0, 0, 0], r);
    g.add(new CylinderGeometry(0.105, 0.08, 0.15, 20, 4), (p, c) => ramp(c, 0.5 + Math.sin(p.x * 60 + p.y * 45) * 0.4, "#a8703f", "#d9a468"), { brush: 1.4 }, [0.13, 0.56, 0], [0.2, 0, -0.5]);
    for (const [x, y, r] of [[-0.13, 0.5, 0.035], [-0.05, 0.6, 0.024], [0.02, 0.5, 0.02], [-0.2, 0.41, 0.02]]) g.add(ball, "#ffd49a", { gloss: 1, glow: 0.8, brush: 0, line: 0.6 }, [x, y, 0.05], [0, 0, 0], r);
    // A star cut from paper, tied on with string.
    g.add(new TorusGeometry(0.142, 0.014, 8, 40), "#b98049", {}, [0, 0.165, 0], [Math.PI / 2, 0, 0]);
    g.add(rope([[0.08, 0.16, 0.12], [0.14, 0.1, 0.22], [0.13, 0, 0.35]], () => 0.009, 14, 6), "#b98049");
    g.add(star(0.155, 0.016), (p, c) => ramp(c, 0.5 + p.y * 3, "#f0a72c", "#ffd95e"), { gloss: 0.3 }, [0.13, -0.09, 0.4], [-0.14, 0.32, -0.15]);
    return g.done();
  },
  /** A pepper hot enough to smoke, and a small yellow one keeping it company. */
  chili() {
    const g = new Painting();
    const pepper = (...tones: string[]) => new Painting()
      .add(rope([[-0.22, 0.3, 0], [-0.24, 0.06, 0.02], [-0.12, -0.2, 0.03], [0.12, -0.37, 0], [0.36, -0.33, 0], [0.44, -0.2, 0]], (u) => 0.215 * Math.min(1, 0.62 + u * 3.4) * Math.sqrt(Math.max(0, 1 - u ** 1.9)) + 0.012, 56, 24), (p, c) => ramp(c, (p.x + 0.42) / 0.86, ...tones), { gloss: 1, glow: 0.4 })
      .add(shaped(new SphereGeometry(1, 30, 12), (p) => { const a = Math.atan2(p.x, p.z), k = p.y < 0 ? 1 + 0.16 * Math.cos(a * 5) : 1; p.set(p.x * 0.16 * k, p.y * (p.y < 0 ? 0.1 * (1 + 0.8 * Math.cos(a * 5)) : 0.07), p.z * 0.16 * k); }), (p, c) => ramp(c, p.y * 5 + 0.5, "#4f8b3a", "#97bf4c"), {}, [-0.22, 0.31, 0], [0, 0, 0.06])
      .add(rope([[-0.22, 0.35, 0], [-0.21, 0.46, 0], [-0.12, 0.55, 0], [-0.03, 0.54, 0]], (u) => 0.034 + u * 0.012, 20, 10), (p, c) => ramp(c, p.x * 4 + 1, "#5d8f3e", "#a4b956"));
    g.put(pepper("#e8892a", "#f7b83a", "#ffe07a"), [0.2, 0.12, -0.2], [0, 0.3, 0.35], 0.62);
    g.put(pepper("#a81524", "#e02a28", "#f4502c", "#ff9a3c"));
    g.add(leaf(0.4, 0.22, { curl: 0.35 }), leafPaint(0.4, ...GREEN), {}, [-0.21, 0.42, 0.02], [-0.3, 0.2, 1.2]);
    // Embers lifting off its tip.
    for (const [x, y, r] of [[0.47, -0.08, 0.032], [0.4, 0.02, 0.022], [0.52, 0.07, 0.018]]) g.add(ball, (p, c) => ramp(c, p.y * 0.5 + 0.5, "#ff7a2c", "#ffe48a"), { glow: 1, brush: 0, line: 0.7 }, [x, y, 0.08], [0, 0, 0], [r * 0.85, r * 1.3, r * 0.85]);
    return g.done();
  },
  /** A fat sage-green teapot, stuffed with the flowers it is brewing. */
  chamomile() {
    const g = new Painting(), pot: [number, number][] = [[0, -0.42], [0.2, -0.42], [0.26, -0.39], [0.39, -0.22], [0.42, -0.06], [0.35, 0.1], [0.24, 0.17], [0.23, 0.2]];
    const glaze = (p: Vector3, c: Parameters<typeof ramp>[0]) => (p.y < -0.33 ? c.set("#a86a44") : ramp(c, (p.y + 0.35) * 1.8, "#5f927d", "#8fc0a0", "#c3dfb8"));
    g.add(turned([...pot, [0, 0.19]], 48, 56), glaze, { gloss: 0.9 });
    g.add(rope([[0.3, -0.16, 0], [0.45, -0.12, 0], [0.5, 0.03, 0], [0.6, 0.15, 0]], (u) => 0.1 - u * 0.052, 24, 16), glaze, { gloss: 0.9 });
    // A cane handle over the top.
    g.add(rope([[-0.31, 0.1, 0], [-0.35, 0.32, 0], [-0.17, 0.54, 0], [0.17, 0.54, 0], [0.35, 0.32, 0], [0.31, 0.1, 0]], () => 0.026, 44, 10), (p, c) => ramp(c, 0.5 + Math.sin(p.x * 55 + p.y * 40) * 0.5, "#a4683a", "#dcae6c"), {});
    g.add(new TorusGeometry(0.235, 0.028, 10, 44), "#c3dfb8", { gloss: 0.8 }, [0, 0.195, 0], [Math.PI / 2, 0, 0]);
    g.add(ball, "#d9a23c", { gloss: 1, glow: 0.7 }, [0, 0.185, 0], [0, 0, 0], [0.215, 0.03, 0.215]);
    for (const [x, y, z, tx, ty, k] of [[-0.08, 0.27, 0.13, -0.6, -0.3, 0.4], [0.12, 0.26, 0.09, -0.5, 0.5, 0.34], [0.02, 0.31, -0.08, -1.1, 0, 0.36], [-0.15, 0.25, -0.05, -0.9, -0.9, 0.28], [0.14, 0.25, -0.1, 0.9, 2.6, 0.32], [-0.06, 0.26, -0.15, 0.7, 3.4, 0.32]]) g.put(daisy(), [x, y, z], [tx, ty, 0.3], k);
    for (const t of [0.6, 2.4, 4.1, 5.4]) g.add(leaf(0.2, 0.09, { curl: 0.5 }), leafPaint(0.2, ...GREEN), {}, [Math.sin(t) * 0.17, 0.22, Math.cos(t) * 0.17], [0.9, t, 0]);
    // And two painted on its side.
    g.put(daisy(9), [-0.1, -0.12, 0.405], [0.1, -0.22, 0.2], 0.24); g.put(daisy(9), [0.12, -0.21, 0.375], [0.35, 0.3, 0], 0.17);
    g.put(daisy(9), [0, -0.12, -0.415], [0.1, Math.PI, 0.2], 0.24);
    return g.done();
  },
  /** A star biscuit with a real four-leaf clover pressed into its icing. */
  lucky_charm() {
    const g = new Painting(), both = [1, -1];
    g.add(star(0.52, 0.12, 1.1), (p, c) => ramp(c, 0.5 + p.y * 0.8 + Math.sin(p.x * 17 + p.y * 11) * 0.1, "#c87a30", "#e8ab55", "#f3c878"), { brush: 1.2 });
    for (const side of both) {
      const f = new Painting();
      f.add(star(0.405, 0.05, 1.1), (p, c) => ramp(c, 0.5 + p.y, "#f4e2c0", "#fffaf0"), { gloss: 0.8, brush: 0.4 }, [0, 0, 0.1]);
      const heart = pillow((u) => { const a = u * TAU, x = Math.sin(a) ** 3 * 0.105, y = 0.125 + (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 0.0068; return [x, y]; }, 0.024, (p) => { p.z += Math.abs(p.x) * 0.35; }, 32, 6);
      for (let i = 0; i < 4; i++) f.add(heart, (p, c) => ramp(c, p.y * 5 - Math.abs(p.x) * 2, "#2f7a3e", "#5fae4a", "#b4d96a"), { gloss: 0.3 }, [0, 0.02, 0.16], [0, 0, (i / 4) * TAU + 0.35]);
      f.add(rope([[0, 0.02, 0.17], [0.04, -0.1, 0.18], [0.01, -0.22, 0.16]], () => 0.014, 14, 8), "#4f8f3f");
      for (const [i, tone] of ["#f58aa0", "#7cc4d8", "#ffcb4a", "#f58aa0", "#7cc4d8"].entries()) { const a = (i / 5) * TAU + TAU / 10; f.add(ball, tone, { gloss: 1 }, [Math.sin(a) * 0.235, Math.cos(a) * 0.235, 0.135], [0, 0, 0], 0.024); }
      g.put(f, [0, 0, 0], [0, side > 0 ? 0 : Math.PI, 0]);
    }
    // A ribbon through the top point.
    g.add(rope([[0, 0.4, 0.13], [-0.05, 0.55, 0.05], [-0.04, 0.68, 0], [0.05, 0.68, 0], [0.05, 0.55, -0.05], [0, 0.4, -0.13]], () => 0.02, 30, 8), "#d8455a");
    for (const x of both) { g.add(pillow((u) => [Math.sin(u * TAU) * 0.07 * (1 - Math.cos(u * TAU) * 0.55), 0.1 - Math.cos(u * TAU) * 0.1], 0.045, undefined, 24, 6), (p, c) => ramp(c, p.y * 5, "#a82a44", "#f0687a"), {}, [0, 0.44, 0.14], [-0.15, 0, x * -1.25]); }
    g.add(ball, "#c93a52", {}, [0, 0.44, 0.15], [0, 0, 0], [0.036, 0.034, 0.028]);
    return g.done();
  },
  /** A willow basket that will not quite shut. */
  picnic() {
    const g = new Painting(), squash = 0.76;
    const weave = shaped(turned([[0, -0.44], [0.31, -0.44], [0.37, -0.36], [0.42, -0.14], [0.455, 0.04], [0.4, 0.05], [0, 0]], 88, 60), (p) => { const r = Math.hypot(p.x, p.z), a = Math.atan2(p.x, p.z); if (r > 0.3 && p.y > -0.42 && p.y < 0.03) { const k = 1 + 0.035 * Math.sin(a * 22) * Math.sign(Math.sin(p.y * 42)) * Math.sqrt(Math.abs(Math.sin(p.y * 42))); p.x *= k; p.z *= k; } p.z *= squash; });
    g.add(weave, (p, c) => { const a = Math.atan2(p.x, p.z / squash); return ramp(c, 0.5 + 0.5 * Math.sin(a * 22) * Math.sign(Math.sin(p.y * 42)) + p.y * 0.4, "#8b5529", "#c28844", "#e8bd77"); }, { brush: 0.8 });
    for (const [y, r] of [[-0.43, 0.32], [0.045, 0.455]]) g.add(new TorusGeometry(r, 0.03, 8, 60), (p, c) => ramp(c, 0.5 + 0.5 * Math.sin(Math.atan2(p.x, p.y) * 30), "#8b5529", "#dcae6c"), {}, [0, y, 0], [Math.PI / 2, 0, 0], [1, squash, 1]);
    // A checked cloth, hanging over the edge in folds.
    const cloth = shaped(runny(() => 0.44, 0.1, (a) => 0.2 + 0.09 * Math.cos(a * 4), 0.05, 120, 16), (p) => { const a = Math.atan2(p.x, p.z), k = 1 + (0.1 - p.y) * 0.22 * Math.cos(a * 12); p.x *= k; p.z *= k * squash; });
    const check = (p: Vector3, c: Parameters<typeof ramp>[0]) => { const a = Math.atan2(p.x, p.z / squash), n = Number(Math.sin(a * 15) > 0) + Number(Math.sin(p.y * 62) > 0); return c.set(["#fff3e0", "#ee8b86", "#c9383f"][n]); };
    g.add(cloth, check, { brush: 0.5 });
    g.add(ball, "#fff3e0", { brush: 0.5 }, [0, 0.07, 0], [0, 0, 0], [0.43, 0.06, 0.43 * squash]);
    g.add(rope([[-0.44, 0.02, 0], [-0.42, 0.34, 0], [-0.2, 0.58, 0], [0.2, 0.58, 0], [0.42, 0.34, 0], [0.44, 0.02, 0]], () => 0.032, 48, 10), (p, c) => ramp(c, 0.5 + 0.5 * Math.sin(p.x * 48 + p.y * 40), "#8b5529", "#dcae6c"));
    // Bread, a cheese, an apple.
    const loaf = (p: Vector3, c: Parameters<typeof ramp>[0]) => ramp(c, 0.35 + 0.55 * Math.sin(p.y * 40 + p.x * 14) ** 5, "#c07a34", "#dfa04e", "#f6d79a");
    g.add(rope([[0, 0, 0], [0, 0.2, 0], [0, 0.44, 0]], (u) => 0.095 * Math.sin(Math.PI * u) ** 0.42, 24, 16), loaf, { brush: 1.2 }, [-0.13, 0.05, -0.04], [0, 0, 0.42]);
    g.add(rope([[0, 0, 0], [0, 0.2, 0], [0, 0.4, 0]], (u) => 0.085 * Math.sin(Math.PI * u) ** 0.42, 24, 16), loaf, { brush: 1.2 }, [-0.02, 0.05, -0.1], [0, 0, 0.08]);
    g.add(new CylinderGeometry(0.15, 0.15, 0.1, 28, 2), (p, c) => c.set(Math.abs(p.y) > 0.045 ? "#fff0b0" : "#e08a2c"), { gloss: 0.4 }, [0.2, 0.17, -0.02], [0.5, 0, -0.5]);
    g.add(shaped(new SphereGeometry(1, 24, 18), (p) => { const dip = 1 - 0.22 * Math.max(0, p.y) ** 6; p.y *= dip * 0.92; }), (p, c) => ramp(c, p.y * 0.5 + 0.5 + p.x * 0.2, "#a81e2c", "#dd3a32", "#f7a24c"), { gloss: 1 }, [0.05, 0.17, 0.17], [0.1, 0, 0.12], 0.125);
    g.add(rope([[0.05, 0.27, 0.17], [0.045, 0.33, 0.175], [0.07, 0.37, 0.18]], () => 0.012, 10, 6), "#6b4326");
    g.add(leaf(0.13, 0.07), leafPaint(0.13, ...GREEN), {}, [0.05, 0.3, 0.175], [-0.2, 0.2, -1]);
    g.put(blossom(), [-0.25, 0.11, 0.26], [-0.35, -0.4, 0], 0.24);
    return g.done();
  },

  /** A shield made from an old shell. */
  shell_up() {
    const g = new Painting();
    g.add(shaped(new SphereGeometry(1, 56, 28), (p) => { p.set(p.x * 0.46, p.y * 0.5, p.z > 0 ? p.z * 0.24 : p.z * 0.07); }), (p, c) => ramp(c, 0.5 + p.y, "#173f49", "#2f6a68"), { gloss: 0.5 });
    // Plates, sitting on the dome.
    const spots: [number, number, number][] = [[0, 0, 0.17], ...Array.from({ length: 6 }, (_, i) => [Math.sin((i / 6) * TAU) * 0.275, Math.cos((i / 6) * TAU) * 0.3, 0.155] as [number, number, number])];
    for (const [x, y, r] of spots) {
      const z = 0.24 * Math.sqrt(Math.max(0, 1 - (x / 0.46) ** 2 - (y / 0.5) ** 2));
      const plate = pillow((u) => { const a = u * TAU, h = r * 0.93 / Math.cos((a % (TAU / 6)) - TAU / 12) * 0.93; return [Math.sin(a) * h, Math.cos(a) * h]; }, 0.045, undefined, 36, 8);
      g.add(plate, (p, c) => ramp(c, Math.hypot(p.x, p.y) / r, "#d6e8a0", "#6fbf9a", "#2f8f8c"), { gloss: 0.9 }, [x, y, z], [-Math.asin(Math.min(0.95, y * 1.45)), Math.asin(Math.min(0.95, x * 1.55)), 0]);
    }
    // A brass rim with rivets, and a leather grip behind.
    const rim = shaped(new TorusGeometry(1, 0.1, 10, 64), (p) => { const a = Math.atan2(p.x, p.y), k = Math.hypot(p.x, p.y) - 1; p.set(Math.sin(a) * (0.465 + k * 0.42), Math.cos(a) * (0.505 + k * 0.42), p.z * 0.5); });
    g.add(rim, (p, c) => ramp(c, 0.5 + p.y, "#a9692a", "#e2a83f", "#ffe08a"), { gloss: 0.8 });
    for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * TAU; g.add(ball, "#fff0b8", { gloss: 1, line: 0.7 }, [Math.sin(a) * 0.468, Math.cos(a) * 0.508, 0.045], [0, 0, 0], 0.02); }
    g.add(rope([[0, 0.24, -0.06], [0, 0.14, -0.16], [0, -0.14, -0.16], [0, -0.24, -0.06]], () => 0.035, 24, 10), "#8a5230");
    return g.done();
  },
  /** A brass horn with a pennant, mid-toot. */
  cheer() {
    const g = new Painting(), h = new Painting(), brass = (p: Vector3, c: Parameters<typeof ramp>[0]) => ramp(c, 0.6 + p.x * 1.6, "#a8621f", "#e6a636", "#ffdf83");
    h.add(turned([[0, -0.5], [0.06, -0.5], [0.065, -0.46], [0.035, -0.42], [0.04, -0.3], [0.055, -0.1], [0.09, 0.1], [0.17, 0.25], [0.31, 0.35], [0.33, 0.36], [0.3, 0.345], [0.15, 0.24], [0, 0.1]], 44, 70), brass, { gloss: 1 });
    h.add(turned([[0, 0.13], [0.06, 0.16], [0.15, 0.27], [0.27, 0.352]], 40, 24), (p, c) => ramp(c, (p.y - 0.13) * 4.5, "#5e1526", "#b32c42", "#e0566a"), { line: 0 });
    for (const y of [-0.3, -0.06]) h.add(new TorusGeometry(y < -0.1 ? 0.045 : 0.062, 0.016, 8, 28), "#fff0b8", { gloss: 0.8 }, [0, y, 0], [Math.PI / 2, 0, 0]);
    g.put(h, [-0.03, 0.05, 0], [0.45, 0, -1.02]);
    // The pennant hangs from the tube on two cords.
    const flag = pillow((u) => { const a = u * 4, k = a % 1; return a < 1 ? [-0.16 + 0.32 * k, 0] : a < 2 ? [0.16, -0.36 * k] : a < 3 ? [0.16 - 0.32 * k, -0.36 + 0.12 * (1 - Math.abs(k * 2 - 1))] : [-0.16, -0.36 + 0.36 * k]; }, 0.016, (p) => { p.z += Math.sin(p.x * 16 + p.y * 7) * 0.025; }, 64, 10);
    g.add(flag, (p, c) => (Math.abs(p.x) > 0.115 ? c.set("#ffd873") : ramp(c, 0.9 + p.y * 2, "#1f6f86", "#49b0bf")), {}, [-0.13, -0.09, 0.04], [0, 0, 0.3]);
    g.add(star(0.085, 0.022), "#fff0b8", { gloss: 0.4 }, [-0.09, -0.24, 0.075], [0, 0, 0.3]);
    g.add(star(0.085, 0.022), "#fff0b8", { gloss: 0.4 }, [-0.09, -0.24, -0.005], [0, 0, 0.3]);
    // What comes out of it.
    for (const [i, [x, y, z]] of ([[0.44, 0.42, 0.1], [0.56, 0.24, 0.14], [0.3, 0.52, 0.05], [0.55, 0.05, 0.12]] as const).entries()) g.add(i % 2 ? ball : star(1, 0.3), ["#ffcb4a", "#f58aa0", "#7cc4d8", "#ff9a4c"][i], { gloss: 0.6 }, [x, y, z], [0.2, 0.2, i], i % 2 ? 0.032 : 0.062);
    return g.done();
  },
  /** A painted cup, a saucer and a biscuit you were not offered. */
  tea_time() {
    const g = new Painting(), cup: [number, number][] = [[0, -0.33], [0.15, -0.33], [0.17, -0.3], [0.2, -0.25], [0.31, -0.1], [0.345, 0.08], [0.36, 0.13]];
    g.add(turned([...cup, [0.335, 0.125], [0.3, 0.05], [0, 0.04]], 48, 56), (p, c) => (p.y > 0.085 ? c.set("#c9873a") : p.y < 0.05 && p.y > 0.015 ? c.set("#4f8f9c") : ramp(c, (p.y + 0.33) * 2, "#e6d3b4", "#fff6e2")), { gloss: 0.9 });
    g.add(ball, (p, c) => ramp(c, 0.5 + p.x * 0.4 + p.z * 0.2, "#a8561f", "#d98a34", "#f3bb5e"), { gloss: 1, glow: 0.6, brush: 0.4 }, [0, 0.075, 0], [0, 0, 0], [0.33, 0.022, 0.33]);
    g.add(rope([[0.31, 0.03, 0], [0.45, 0.06, 0], [0.49, -0.07, 0], [0.4, -0.17, 0], [0.27, -0.16, 0]], () => 0.03, 30, 12), "#fff1d8", { gloss: 0.7 });
    g.add(turned([[0, -0.41], [0.2, -0.41], [0.28, -0.385], [0.5, -0.31], [0.52, -0.295], [0.49, -0.29], [0.28, -0.345], [0, -0.35]], 56, 50), (p, c) => { const r = Math.hypot(p.x, p.z); return c.set(r > 0.485 ? "#c9873a" : r > 0.41 && r < 0.45 ? "#4f8f9c" : "#fbeed4"); }, { gloss: 0.7 });
    // Flowers round the cup, brushed on.
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.15, r = 0.3; g.put(blossom("#e4727e", "#b83a52"), [Math.sin(a) * r, -0.09, Math.cos(a) * r], [0.45, a, i], 0.13); g.add(leaf(0.09, 0.05), leafPaint(0.09, ...GREEN), { line: 0.5 }, [Math.sin(a + 0.27) * 0.295, -0.12, Math.cos(a + 0.27) * 0.295], [0.4, a + 0.27, 0.9]); }
    g.add(new CylinderGeometry(0.12, 0.12, 0.045, 24, 1), (p, c) => c.set(Math.abs(p.x) + Math.abs(p.z) > 0.12 ? "#c57f38" : "#e4aa5c"), { brush: 1.3 }, [-0.27, -0.27, 0.27], [0.45, 0, 0.3]);
    for (const [x, z] of [[-0.3, 0.29], [-0.24, 0.3], [-0.27, 0.24]]) g.add(bead, "#5e3420", { line: 0 }, [x, -0.245 + (0.27 - z) * 0.4 + (x + 0.27) * 0.3, z], [0, 0, 0], 0.017);
    steam(g, -0.12, 0.16, 0, 1.05); steam(g, 0.1, 0.2, 0.04, 0.8);
    return g.done();
  },
  /** A striped rubber ball, leaving its spring. */
  first_bounce() {
    const g = new Painting(), coil: [number, number, number][] = Array.from({ length: 50 }, (_, i) => { const u = i / 49, a = u * TAU * 3.25; return [Math.sin(a) * (0.23 - u * 0.05), -0.47 + u * 0.36, Math.cos(a) * (0.23 - u * 0.05)]; });
    g.add(rope(coil, () => 0.03, 150, 9), (p, c) => ramp(c, 0.5 + p.z * 2, "#77808f", "#b9c6cf", "#eef5f0"), { gloss: 0.8 });
    g.add(turned([[0, -0.53], [0.29, -0.53], [0.31, -0.5], [0.28, -0.47], [0, -0.47]], 36, 20), WOOD);
    g.add(shaped(new SphereGeometry(0.33, 96, 48)), (p, c) => { const a = Math.atan2(p.x, p.z); return Math.abs(p.y) > 0.29 ? c.set("#ffd15a") : ramp(c, 0.5 + p.y, ...(Math.sin(a * 4) > 0 ? ["#c02c3a", "#ee5146"] : ["#f0d9b0", "#fff6e0"])); }, { gloss: 1 }, [0, 0.25, 0], [0.4, 0.3, 0.35]);
    for (const [x, y, t] of [[-0.42, 0.02, 0.75], [0.42, 0.02, -0.75], [-0.38, -0.16, 1.2], [0.38, -0.16, -1.2]]) g.add(rope([[0, 0, 0], [0, 0.07, 0], [0, 0.15, 0]], (u) => 0.026 * Math.sin(Math.PI * (0.15 + u * 0.75)), 10, 8), "#ffe9b0", {}, [x, y, 0], [0, 0, t]);
    return g.done();
  },
  /** Two vines chasing each other round. */
  tag_back() {
    const g = new Painting();
    const vine = (light: string, dark: string, tip: string) => {
      const v = new Painting(), at = (a: number, r = 0.33): [number, number, number] => [Math.sin(a) * r, Math.cos(a) * r, 0.05 * Math.cos(a * 2)];
      v.add(rope(Array.from({ length: 12 }, (_, i) => at(0.15 + (i / 11) * 2.1)), (u) => (0.026 + 0.06 * u ** 0.8) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 0.86) / 0.14) ** 2)), 44, 14), (p, c) => ramp(c, Math.atan2(p.x, p.y) / 2.3 + Math.sin(p.x * 40) * 0.06, dark, light), { gloss: 0.7 });
      // The point of the arrow is a leaf.
      v.add(leaf(0.4, 0.4, { curl: 0.12, fold: 0.25, thick: 0.05 }), leafPaint(0.4, light, tip, "#fff3c4"), { gloss: 0.3 }, at(2.2), [0, 0, Math.PI - 0.72]);
      for (const [a, side] of [[0.85, 1], [1.4, -1]]) v.add(leaf(0.15, 0.09), leafPaint(0.15, dark, tip, "#fff3c4"), {}, at(a, 0.33 + side * 0.05), [0, 0, -a - (side > 0 ? 0.6 : 2.5)]);
      return v.add(ball, tip, { gloss: 0.8 }, at(0.12), [0, 0, 0], 0.045);
    };
    g.put(vine("#3fae9c", "#1f6f74", "#a5e0b4"), [0.03, 0, 0]); g.put(vine("#ee7a3c", "#b8432c", "#ffc566"), [-0.03, 0, 0], [0, 0, Math.PI]);
    return g.done();
  },
  /** The moment something goes off. */
  counter_pop() {
    const g = new Painting();
    const burst = (n: number, out: number, inn: number, turn: number) => pillow((u) => { const a = u * TAU, k = Math.abs(((u * n) % 1) * 2 - 1), odd = Math.floor(u * n + 0.5) % 2 ? 0.86 : 1, r = inn + (out * odd - inn) * k ** 1.25; return [Math.sin(a + turn) * r, Math.cos(a + turn) * r]; }, 0.09, undefined, 120, 10);
    for (const side of [0, Math.PI]) {
      const f = new Painting();
      f.add(burst(12, 0.5, 0.29, 0), (p, c) => ramp(c, (Math.hypot(p.x, p.y) - 0.15) * 3, "#ff9a3c", "#ee4a32", "#b3202f"), { gloss: 0.4 });
      f.add(burst(10, 0.35, 0.2, 0.3), (p, c) => ramp(c, Math.hypot(p.x, p.y) * 3, "#fff0a0", "#ffc83a", "#f59a2c"), { gloss: 0.3, glow: 0.4 }, [0, 0, 0.07]);
      f.add(burst(8, 0.19, 0.11, 0), "#fffbe6", { glow: 0.4, brush: 0.4 }, [0, 0, 0.13]);
      g.put(f, [0, 0, 0], [0, side, 0]);
    }
    for (const [i, a] of [0.45, 1.5, 2.6, 3.7, 4.75, 5.75].entries()) { const r = 0.52 + (i % 2) * 0.05; g.add(i % 2 ? ball : star(1, 0.35), i % 2 ? "#ffd873" : "#fff0b8", { glow: 0.5 }, [Math.sin(a) * r, Math.cos(a) * r, 0.05], [0, 0, a], i % 2 ? 0.032 : 0.06); }
    return g.done();
  },

  /** Gear. Half an acorn, strapped on. */
  acornhelm() {
    const g = new Painting();
    g.add(turned([[0, -0.08], [0.4, -0.1], [0.47, -0.06], [0.45, 0.12], [0.3, 0.3], [0, 0.37]], 48, 30), "#5e3a24");
    scales(g, 0.47, 0.03, 0.31, 6, "#e0b276", "#ab7343", "#744829");
    g.add(new TorusGeometry(0.465, 0.05, 12, 56), (p, c) => ramp(c, 0.5 + p.z * 4, "#a9692a", "#e2a83f", "#ffe08a"), { gloss: 0.9 }, [0, -0.07, 0], [Math.PI / 2, 0, 0], [1, 1, 1.1]);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + 0.3; g.add(ball, "#fff0b8", { gloss: 1, line: 0.7 }, [Math.sin(a) * 0.508, -0.07, Math.cos(a) * 0.508], [0, 0, 0], 0.024); }
    g.add(rope([[0, 0.33, 0], [0.01, 0.42, 0], [0.05, 0.49, 0]], (u) => 0.05 - u * 0.012, 14, 10), "#7a4c2c");
    g.add(leaf(0.5, 0.3, { lobes: 4, curl: 0.4, fold: 0.25 }), leafPaint(0.5, "#5c8c3c", "#b9c653", "#e6e59c"), {}, [0.03, 0.44, 0], [-0.3, 0.2, -1.05]);
    g.add(leaf(0.38, 0.24, { lobes: 4, curl: 0.35, fold: 0.25 }), leafPaint(0.38, "#d9702b", "#f3b13f", "#ffdf8c"), {}, [0.03, 0.46, 0], [-0.3, -0.2, 0.75]);
    // Chin strap with a buckle.
    g.add(rope([[-0.44, -0.1, 0.05], [-0.4, -0.34, 0.12], [-0.17, -0.52, 0.2], [0.17, -0.52, 0.2], [0.4, -0.34, 0.12], [0.44, -0.1, 0.05]], () => 0.032, 44, 10), (p, c) => ramp(c, 0.5 + p.y, "#7c4526", "#b87444"), {});
    g.add(new TorusGeometry(0.055, 0.017, 8, 24), "#ffd873", { gloss: 1 }, [0.2, -0.505, 0.21], [0, 0, 0.3]);
    return g.done();
  },
  /** Knitted for a teapot. Worn as a cape. */
  teacosy() {
    const g = new Painting(), tones = [["#c9743f", "#f0a55c"], ["#e8d2a8", "#fff3da"], ["#3f8a86", "#79c0a8"]];
    const band = (y: number) => tones[y > 0.12 ? 2 : y > 0.04 ? 1 : y > -0.14 ? 0 : y > -0.22 ? 1 : 2];
    // Every stitch is a small bump, leaning left then right.
    const knit = shaped(turned([[0, -0.44], [0.46, -0.45], [0.49, -0.4], [0.45, -0.15], [0.39, 0.08], [0.24, 0.24], [0.11, 0.3], [0, 0.31]], 120, 84), (p) => { const a = Math.atan2(p.x, p.z), r = Math.hypot(p.x, p.z), side = Math.sin(p.y * 52) * 0.05, k = r > 0.1 && p.y > -0.42 ? 1 + 0.045 * Math.abs(Math.sin((a + side) * 15)) + 0.02 * Math.abs(Math.sin(p.y * 52)) + 0.05 * Math.max(0, -p.y) * Math.cos(a * 5) : 1; p.x *= k; p.z *= k; });
    g.add(knit, (p, c) => ramp(c, Math.abs(Math.sin((Math.atan2(p.x, p.z) + Math.sin(p.y * 52) * 0.05) * 15)) * 0.7 + Math.abs(Math.sin(p.y * 52)) * 0.3, ...band(p.y)), { brush: 0.6 });
    g.add(shaped(new TorusGeometry(0.47, 0.055, 12, 120), (p) => { const a = Math.atan2(p.x, p.y), k = 1 + 0.04 * Math.abs(Math.sin(a * 20)); p.x *= k; p.y *= k; }), (p, c) => ramp(c, Math.abs(Math.sin(Math.atan2(p.x, p.y) * 20)), "#e2c999", "#fff3da"), {}, [0, -0.42, 0], [Math.PI / 2, 0, 0]);
    // A pompom, shaggy all over.
    for (let i = 0; i < 46; i++) { const y = 1 - (i / 45) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; g.add(bead, (p, c) => ramp(c, 0.5 + p.y * 0.5, i % 3 ? "#e2c999" : "#e08a4c", i % 3 ? "#fff8e6" : "#ffc07c"), { line: 0.6 }, [Math.sin(a) * r * 0.1, 0.39 + y * 0.1, Math.cos(a) * r * 0.1], [0, 0, 0], 0.048); }
    // Fastened with a big button.
    g.add(new CylinderGeometry(0.085, 0.085, 0.035, 28, 1), WOOD, { gloss: 0.5 }, [0, 0.0, 0.445], [Math.PI / 2 - 0.25, 0, 0]);
    for (const [x, y] of [[-0.022, 0.022], [0.022, 0.022], [-0.022, -0.022], [0.022, -0.022]]) g.add(bead, "#4a2a18", { line: 0 }, [x, y + 0.004, 0.464 - y * 0.25], [0, 0, 0], 0.012);
    return g.done();
  },
  /** Red as the pepper it is named for, and nearly as warm. */
  chiliscarf() {
    const g = new Painting();
    const rib = (n: number) => (p: Vector3, c: Parameters<typeof ramp>[0]) => ramp(c, Math.abs(Math.sin(Math.atan2(p.x, p.y) * n)), "#b3202f", "#ea4a3a");
    const loop = (r: number, thick: number) => shaped(new TorusGeometry(r, thick, 16, 150), (p) => { const a = Math.atan2(p.x, p.y), cx = Math.sin(a) * r, cy = Math.cos(a) * r, k = 1 + 0.12 * Math.abs(Math.sin(a * 21)); p.set(cx + (p.x - cx) * k, cy + (p.y - cy) * k, p.z * k * 1.25); });
    g.add(loop(0.32, 0.105), rib(21), { brush: 0.7 }, [0, 0.2, 0], [Math.PI / 2 - 0.12, 0, 0.1]);
    g.add(loop(0.27, 0.09), rib(21), { brush: 0.7 }, [0.01, 0.33, -0.01], [Math.PI / 2 + 0.1, 0.08, 0.4]);
    // Two ends, striped, with a fringe.
    for (const [x, long, z, lean] of [[-0.08, 0.52, 0.4, 0.14], [0.14, 0.4, 0.36, -0.2]]) {
      const end = new Painting(), slab = pillow((u) => { const a = u * TAU, sq = (v: number) => Math.sign(v) * Math.abs(v) ** 0.35; return [sq(Math.sin(a)) * 0.115, -long / 2 + sq(Math.cos(a)) * long / 2]; }, 0.05, (p) => { p.z += Math.sin(p.y * 7) * 0.03 + 0.012 * Math.abs(Math.sin(p.x * 60)); }, 96, 20);
      end.add(slab, (p, c) => { const v = -p.y / long; return v > 0.62 && v < 0.7 || v > 0.78 && v < 0.86 ? ramp(c, Math.abs(Math.sin(p.x * 60)), "#f0b040", "#ffe08a") : ramp(c, Math.abs(Math.sin(p.x * 60)), "#b3202f", "#ea4a3a"); }, { brush: 0.7 });
      for (let i = 0; i < 6; i++) end.add(rope([[0, 0, 0], [0.004, -0.05, 0], [0, -0.1, 0]], () => 0.017, 8, 6), i % 2 ? "#ffd873" : "#d8382f", {}, [-0.09 + i * 0.036, -long + 0.01, 0.02], [0, 0, (i - 2.5) * 0.05]);
      g.put(end, [x, 0.2, z], [-0.08, 0, lean]);
    }
    g.add(ball, (p, c) => ramp(c, Math.abs(Math.sin(p.x * 9)), "#b3202f", "#ea4a3a"), {}, [0.02, 0.2, 0.42], [0, 0, 0.3], [0.13, 0.1, 0.09]);
    // A little pepper charm, sewn on.
    g.add(rope([[0, 0.07, 0], [-0.01, 0, 0], [0.03, -0.07, 0], [0.08, -0.09, 0]], (u) => 0.034 * Math.sqrt(Math.max(0, 1 - u ** 2)) + 0.004, 18, 10), "#ff9a3c", { gloss: 1 }, [-0.02, 0.19, 0.525]);
    g.add(ball, "#5d8f3e", {}, [-0.02, 0.262, 0.525], [0, 0, 0], [0.032, 0.02, 0.032]);
    return g.done(0.9);
  },
  /** A strawberry you can keep things in. */
  berrypack() {
    const g = new Painting();
    const body = shaped(new SphereGeometry(1, 48, 32), (p) => { const sq = (v: number, k: number) => Math.sign(v) * Math.abs(v) ** k, w = 0.4 + p.y * 0.05; p.set(sq(p.x, 0.75) * w, sq(p.y, 0.72) * 0.42, sq(p.z, 0.8) * 0.27); });
    g.add(body, (p, c) => ramp(c, 0.5 + p.y, "#b01c30", "#dc3440", "#ee5a4c"), { brush: 1.1, gloss: 0.15 }, [0, -0.06, 0]);
    // Seeds, stitched on.
    for (const [x, y] of [[-0.27, -0.06], [0.27, -0.06], [-0.33, -0.18], [0.33, -0.18], [-0.27, -0.34], [0.27, -0.34]]) g.add(ball, "#ffd97a", { line: 0.6 }, [x, y, 0.215 - Math.abs(x) * 0.12], [0, x, 0], [0.017, 0.03, 0.014]);
    // A pocket, a leafy flap over the top, and its buckle.
    const soft = pillow((u) => { const a = u * TAU, sq = (v: number) => Math.sign(v) * Math.abs(v) ** 0.5; return [sq(Math.sin(a)) * 0.2, sq(Math.cos(a)) * 0.13]; }, 0.075, undefined, 48, 10);
    g.add(soft, (p, c) => ramp(c, 0.5 + p.y * 3, "#a3182c", "#d8383f"), {}, [0, -0.29, 0.245]);
    g.add(rope([[-0.17, -0.2, 0.29], [0, -0.21, 0.325], [0.17, -0.2, 0.29]], () => 0.02, 20, 8), "#f3d9a4");
    g.add(shaped(new SphereGeometry(1, 72, 20, 0, TAU, 0, Math.PI * 0.62), (p) => { const a = Math.atan2(p.x, p.z), low = Math.max(0, 0.45 - p.y), sq = (v: number, k: number) => Math.sign(v) * Math.abs(v) ** k; const drop = low * (0.02 + 0.17 * Math.abs(Math.cos(a * 3.5))); p.set(sq(p.x, 0.78) * 0.43, 0.15 + p.y * 0.24 - drop * 1.5, sq(p.z, 0.82) * 0.3); }), (p, c) => ramp(c, p.y * 1.6 + 0.35, "#3f7d3c", "#79ad47", "#b9d668"), {});
    g.add(rope([[0, 0.24, 0.27], [0, 0.08, 0.33], [0, -0.08, 0.33]], () => 0.03, 18, 8), "#9a5b32");
    g.add(new TorusGeometry(0.05, 0.016, 8, 24), "#ffd873", { gloss: 1 }, [0, -0.02, 0.36]);
    // A blanket rolled on top, tied twice. Straps behind.
    g.add(rope([[-0.34, 0, 0], [0, 0, 0], [0.34, 0, 0]], () => 0.105, 30, 20), (p, c) => ramp(c, 0.5 + 0.5 * Math.sin(p.x * 34), "#f0dcb4", "#4f8f9c"), { brush: 0.8 }, [0, 0.47, 0]);
    for (const x of [-0.34, 0.34]) g.add(new TorusGeometry(0.055, 0.02, 8, 22), "#d9c196", {}, [x, 0.47, 0], [0, Math.PI / 2, 0]);
    for (const x of [-0.17, 0.17]) { g.add(new TorusGeometry(0.112, 0.02, 8, 30), "#9a5b32", {}, [x, 0.47, 0], [0, Math.PI / 2, 0]); g.add(rope([[x, 0.3, -0.24], [x * 1.2, 0.2, -0.4], [x * 1.3, -0.15, -0.4], [x * 1.2, -0.38, -0.22]], () => 0.034, 26, 8), "#9a5b32"); }
    g.put(blossom(), [-0.27, 0.29, 0.25], [-0.3, -0.4, 0.2], 0.26);
    return g.done();
  },
  /** Soft boots with a star on each, for jumping further than you should. */
  starboots() {
    const g = new Painting(), one = new Painting(), hide = (p: Vector3, c: Parameters<typeof ramp>[0]) => ramp(c, 0.45 + p.y * 1.1 + p.z * 0.35, "#2c3a78", "#4a5fae", "#7d93d8");
    // Leg and foot are one bent tube. The sole and cuff go on after.
    one.add(rope([[0, 0.36, -0.03], [0, 0.12, -0.05], [0, -0.14, -0.06], [0, -0.3, 0.03], [0, -0.315, 0.2], [0, -0.33, 0.38]], (u) => (u < 0.45 ? 0.175 - u * 0.06 : 0.148 + Math.sin(((u - 0.45) / 0.55) * Math.PI) * 0.035) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 0.8) / 0.2) ** 2.4)), 60, 26), hide, { gloss: 0.5 });
    one.add(pillow((u) => { const a = u * TAU, y = Math.cos(a); return [Math.sin(a) * (0.17 + 0.02 * y), 0.12 + y * 0.29]; }, 0.045, undefined, 44, 8), "#b98049", {}, [0, -0.475, 0], [Math.PI / 2, 0, 0]);
    one.add(new TorusGeometry(0.165, 0.075, 14, 40), (p, c) => ramp(c, 0.5 + 0.5 * Math.sin(Math.atan2(p.x, p.y) * 14), "#f0dcb4", "#fffaf0"), { brush: 1.4 }, [0, 0.35, -0.03], [Math.PI / 2, 0, 0]);
    one.add(ball, "#1f2850", { line: 0 }, [0, 0.36, -0.03], [0, 0, 0], [0.12, 0.03, 0.12]);
    one.add(rope([[-0.16, -0.2, 0.0], [-0.12, -0.13, 0.12], [0, -0.115, 0.165], [0.12, -0.13, 0.12], [0.16, -0.2, 0.0]], () => 0.024, 26, 8), "#c98d4e");
    for (const x of [-1, 1]) one.add(star(0.1, 0.028), (p, c) => ramp(c, 0.5 + p.y * 4, "#f0a72c", "#ffe27a"), { gloss: 0.8, glow: 0.3 }, [x * 0.16, 0.12, -0.04], [0, x * Math.PI / 2, 0]);
    one.add(star(0.085, 0.028), (p, c) => ramp(c, 0.5 + p.y * 4, "#f0a72c", "#ffe27a"), { gloss: 0.8, glow: 0.3 }, [0, 0.12, 0.12]);
    // One stands, one is on its way.
    g.put(one, [0.2, -0.02, -0.06], [0, 0.55, 0], 0.95); g.put(one, [-0.22, 0.05, 0.1], [0.28, 0.75, 0.08], 0.95);
    return g.done();
  },
};

/** Small parts that other painted models use too. */
export { blossom, scales, star, WOOD };
