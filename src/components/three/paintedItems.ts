/** The treats, painted like things from a storybook kitchen. Each is about 1 tall and centred on the origin. */
import { CylinderGeometry, TorusGeometry } from "three";
import { ball, bead, leaf, leafPaint, Painting, pillow, ramp, rope, runny, turned, widthAt } from "./paintKit";

const TAU = Math.PI * 2;
/** Five round petals and a yolk, about 1 across, facing the viewer. */
function blossom(petal = "#fff8ec", blush = "#f7b9bd") {
  const g = new Painting(), one = pillow((u) => [Math.sin(u * TAU) * 0.2, 0.3 - Math.cos(u * TAU) * 0.22], 0.035, (p) => { p.z += p.y * p.y * 0.5; }, 20, 6);
  for (let i = 0; i < 5; i++) g.add(one, (p, c) => ramp(c, p.y * 2.4, blush, petal, petal), { brush: 0.5 }, [0, 0, i * 0.004], [0, 0, (i / 5) * TAU]);
  return g.add(ball, (p, c) => ramp(c, p.y * 0.5 + 0.5, "#e58a25", "#ffd34a"), {}, [0, 0, 0.05], [0, 0, 0], [0.12, 0.12, 0.08]);
}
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
    for (let row = 0; row < 6; row++) {
      const u = row / 6, r = 0.415 * Math.cos(u * 1.4), y = 0.085 + 0.285 * Math.sin(u * 1.5), n = 22, w = r * 0.165;
      for (let i = 0; i < n; i++) { const a = ((i + (row % 2) / 2) / n) * TAU, lift = u * 1.25; g.add(bead, (p, c) => ramp(c, 0.5 - p.y * 0.5, "#caa06a", "#9a6a40", "#6e4529"), { brush: 0.6, line: 0.7 }, [Math.sin(a) * r, y, Math.cos(a) * r], [-lift, a, 0], [w, 0.068, 0.028]); }
    }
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
    const star = pillow((u) => { const a = u * TAU, r = 0.085 + 0.07 * ((Math.cos(a * 5) + 1) / 2) ** 1.3; return [Math.sin(a) * r, Math.cos(a) * r]; }, 0.016, undefined, 60, 8);
    g.add(star, (p, c) => ramp(c, 0.5 + p.y * 3, "#f0a72c", "#ffd95e"), { gloss: 0.3 }, [0.13, -0.09, 0.4], [-0.14, 0.32, -0.15]);
    return g.done();
  },
};
