/** Houses, roofs and towers, a little crooked, as if drawn by hand. Lamps come on by themselves as the light goes. */
import { createRng, type RNG } from "../../../game/rng";
import { box, dot, fade, type G, glow, leaves, poly, type Pt, seen } from "./brush";
import { css, type Light, mix, rgb } from "./light";

const LAMP = "#ffc765";
type Home = {
  x: number; y: number; w: number; h: number; roof: number; seed: number; wall: string; tile: string; far?: number;
  /** Dark beams across the plaster. */ beams?: string; shutters?: string; door?: boolean; flowers?: boolean; chimney?: boolean;
  /** Whether the ridge runs across the picture, or the gable end faces you. */ along?: boolean;
  floors?: number; bays?: number; shop?: string;
  /** Somebody is always in. */ lived?: boolean;
};

export function pane(g: G, l: Light, rng: RNG, x: number, y: number, w: number, h: number, o: { far?: number; frame?: string; arch?: boolean; on?: number } = {}) {
  const far = o.far ?? 0, on = l.mix.lamp > 0 && rng.next() < (o.on ?? 0.3 + l.mix.lamp * 0.45), b = w * 0.12;
  const hole = (grow: number, fill: string | CanvasGradient) => {
    g.fillStyle = fill;
    g.beginPath();
    if (o.arch) { g.moveTo(x - grow, y - grow); g.lineTo(x - grow, y + h - w / 2); g.arc(x + w / 2, y + h - w / 2, w / 2 + grow, Math.PI, 0, true); g.lineTo(x + w + grow, y - grow); }
    else g.rect(x - grow, y - grow, w + grow * 2, h + grow * 2);
    g.fill();
  };
  hole(b, l.of(o.frame ?? "#fff4e0", 0.62, far));
  hole(0, on ? fade(g, y + h, y, "#ffdf94", "#ffb455") : fade(g, y + h, y, l.of("#6f9cc4", 0.7, far), l.of("#3d5a86", 0.45, far)));
  if (!on) { g.globalAlpha = 0.4; poly(g, [[x + w * 0.12, y + h * 0.5], [x + w * 0.5, y + h * 0.92], [x + w * 0.72, y + h * 0.92], [x + w * 0.12, y + h * 0.28]], l.of("#eaf6ff", 0.9, far)); g.globalAlpha = 1; }
  box(g, x + w / 2 - b * 0.28, y, b * 0.56, h, l.of(o.frame ?? "#fff4e0", 0.5, far));
  box(g, x, y + h * 0.52, w, b * 0.56, l.of(o.frame ?? "#fff4e0", 0.5, far));
  if (on) glow(g, x + w / 2, y + h / 2, w * 2.6, LAMP, 0.34 * l.mix.lamp * (1 - far * 0.5));
  return on;
}

/** A pitched roof, one tile at a time, darker under each row. */
function tiles(g: G, l: Light, rng: RNG, shape: Pt[], colour: string, lit: number, far: number, size: number) {
  g.save();
  g.beginPath();
  shape.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = l.of(colour, lit, far);
  g.fill();
  g.clip();
  const xs = shape.map((p) => p[0]), ys = shape.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  for (let y = y1, r = 0; y > y0 - size; y -= size * 0.72, r++) {
    for (let x = x0 - (r % 2) * size * 0.5; x < x1; x += size) {
      const k = lit + rng.range(-0.2, 0.2) + ((y - y0) / (y1 - y0)) * 0.12;
      dot(g, x + size / 2, y - size * 0.2, size * 0.52, l.of(colour, k - 0.3, far), size * 0.5);
      dot(g, x + size / 2, y - size * 0.1, size * 0.48, l.of(colour, k, far), size * 0.46);
    }
  }
  if (l.snow) {
    g.fillStyle = l.of("#f4f8ff", lit + 0.25, far);
    g.beginPath();
    g.moveTo(x0, y1 + 1);
    for (let i = 0; i <= 30; i++) g.lineTo(x0 + ((x1 - x0) * i) / 30, y0 + (y1 - y0) * (0.1 + 0.07 * Math.sin(i * 1.9) + rng.range(0, 0.05)));
    g.lineTo(x1, y1 + 1);
    g.fill();
  }
  g.restore();
}

export function home(g: G, l: Light, o: Home) {
  if (!seen(g, o.x - o.w * 0.4, o.x + o.w * 1.4)) return;
  const rng = createRng(o.seed), far = o.far ?? 0, { x, y, w, h, roof } = o, floors = o.floors ?? 2, bays = o.bays ?? 2, sunny = l.from, wall = 0.74 + rng.range(-0.05, 0.08), lean = rng.range(-0.02, 0.02) * w;
  const eave = w * 0.09, tile = Math.max(0.07, w * 0.055);
  if (o.chimney) {
    const cx = x + w * (rng.chance(0.5) ? 0.24 : 0.7), cy = y + h + roof * (o.along ? 0.62 : 0.3), ch = roof * (o.along ? 0.62 : 0.75);
    box(g, cx, cy, w * 0.12, ch, l.of("#b5796a", 0.6, far));
    box(g, sunny > 0 ? cx : cx + w * 0.075, cy, w * 0.045, ch, l.of("#8f5a58", 0.25, far));
    box(g, cx - w * 0.015, cy + ch, w * 0.15, w * 0.035, l.of(l.snow ? "#f4f8ff" : "#d9a088", 0.8, far));
  }
  const body: Pt[] = o.along ? [[x, y], [x + w, y], [x + w + lean, y + h], [x + lean, y + h]] : [[x, y], [x + w, y], [x + w + lean, y + h], [x + w / 2 + lean, y + h + roof], [x + lean, y + h]];
  poly(g, body, fade(g, y + h + roof, y, l.of(o.wall, wall + 0.12, far), l.of(o.wall, wall, far), l.of(o.wall, wall - 0.24, far)));
  g.save();
  g.beginPath(); body.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.clip();
  for (let i = 0; i < 46; i++) dot(g, x + rng.next() * w, y + rng.next() * (h + roof), w * rng.range(0.04, 0.16), l.of(o.wall, wall + rng.range(-0.22, 0.22), far, 0.22), w * rng.range(0.015, 0.05), rng.range(-0.3, 0.3));
  const shadeX = sunny > 0 ? x : x + w * 0.78; // the side away from the sun
  box(g, shadeX, y, w * 0.22, h + roof, l.of(o.wall, 0.12, far, 0.24));
  box(g, x, y + h - w * 0.1, w, w * 0.1, l.of(o.wall, 0.05, far, 0.32)); // under the eaves
  const storey = h / floors;
  if (o.beams) {
    const t = w * 0.032, c = (k: number) => l.of(o.beams!, k, far), bar = (x0: number, y0: number, x1: number, y1: number) => { g.strokeStyle = c(rng.range(0.4, 0.75)); g.lineWidth = t; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    for (let f = 1; f <= floors; f++) bar(x, y + storey * f, x + w, y + storey * f + rng.range(-0.01, 0.01) * w);
    for (let b = 0; b <= bays; b++) bar(x + (w * b) / bays, y + storey, x + (w * b) / bays, y + h);
    for (let f = 1; f < floors; f++) for (const s of [0, 1]) bar(x + w * s, y + storey * (f + 0.05), x + w * (s ? 1 - 0.2 / bays * 2 : 0.2 / bays * 2), y + storey * (f + 0.95));
    if (!o.along) { bar(x + w * 0.5, y + h, x + w * 0.5, y + h + roof); bar(x + w * 0.2, y + h + roof * 0.38, x + w * 0.8, y + h + roof * 0.38); }
  }
  g.restore();
  // Windows, their shutters, and what grows under them.
  const ww = (w / bays) * 0.36, wh = Math.min(storey * 0.56, ww * 1.45);
  for (let f = 0; f < floors; f++) for (let b = 0; b < bays; b++) {
    const cx = x + (w * (b + 0.5)) / bays, wy = y + storey * f + storey * 0.26;
    if (f === 0 && (o.shop || (o.door && b === Math.floor(bays / 2)))) continue;
    if (o.shutters) for (const s of [-1, 1]) {
      box(g, cx + s * ww * 0.82 - ww * 0.22, wy - ww * 0.05, ww * 0.44, wh + ww * 0.1, l.of(o.shutters, 0.55 + s * sunny * 0.16, far));
      for (let k = 1; k < 6; k++) box(g, cx + s * ww * 0.82 - ww * 0.17, wy + (wh * k) / 6, ww * 0.34, wh * 0.025, l.of(o.shutters, 0.1, far));
    }
    pane(g, l, rng, cx - ww / 2, wy, ww, wh, { far, on: o.lived ? l.mix.lamp * 2 : undefined });
    if (o.flowers) {
      box(g, cx - ww * 0.72, wy - ww * 0.3, ww * 1.44, ww * 0.24, l.of("#a5684a", 0.55, far));
      for (let k = 0; k < 26; k++) dot(g, cx + rng.range(-0.76, 0.76) * ww, wy - ww * rng.range(-0.1, 0.3), ww * rng.range(0.06, 0.12), l.of(k < 13 ? rng.pick(["#4f9150", "#7db956"]) : l.snow ? "#f4f8ff" : rng.pick(["#ff7d92", "#ffd25e", "#ffffff", "#f25a78"]), rng.range(0.5, 1), far));
    }
  }
  if (o.shop) {
    const sy = y + storey * 0.1, sh = storey * 0.55, lit = l.mix.lamp > 0.2;
    box(g, x + w * 0.05, y, w * 0.9, storey * 0.86, l.of("#6b4638", 0.45, far));
    for (const [a, b] of [[0.1, 0.58], [0.66, 0.9]]) {
      box(g, x + w * a, a > 0.6 ? y : sy, w * (b - a), a > 0.6 ? sh + storey * 0.1 : sh, lit ? fade(g, sy + sh, sy, "#ffe3a0", "#ffb055") : l.of("#5d7fa0", 0.6, far));
      box(g, x + (w * (a + b)) / 2 - w * 0.008, sy, w * 0.016, sh, l.of("#6b4638", 0.5, far));
    }
    for (let k = 0; k < 9; k++) dot(g, x + w * rng.range(0.13, 0.55), sy + storey * 0.07, w * 0.03, l.of(rng.pick(["#e8a45c", "#f6d58c", "#d97b6c", "#f3efe2"]), 0.85, far));
    if (lit) glow(g, x + w * 0.4, sy + sh * 0.4, w * 0.9, LAMP, 0.5 * l.mix.lamp);
    const ay = y + storey * 0.86, n = 8;
    for (let k = 0; k < n; k++) poly(g, [[x + (w * k) / n, ay], [x + (w * (k + 1)) / n, ay], [x + (w * (k + 1)) / n * 1 + (k + 1 - n / 2) * w * 0.008, ay - storey * 0.24], [x + (w * k) / n + (k - n / 2) * w * 0.008, ay - storey * 0.24]], l.of(k % 2 ? "#fff6e6" : o.shop, 0.86 - (k / n) * 0.2 * -sunny, far));
  } else if (o.door) {
    const dw = Math.min(w * 0.2, storey * 0.42), dx = x + (w * (Math.floor(bays / 2) + 0.5)) / bays - dw / 2, dh = storey * 0.72;
    g.fillStyle = l.of("#f3e3c6", 0.6, far); g.beginPath(); g.moveTo(dx - dw * 0.14, y); g.lineTo(dx - dw * 0.14, y + dh - dw / 2); g.arc(dx + dw / 2, y + dh - dw / 2, dw * 0.64, Math.PI, 0, true); g.lineTo(dx + dw * 1.14, y); g.fill();
    g.fillStyle = l.of(o.shutters ?? "#7b5a86", 0.6, far); g.beginPath(); g.moveTo(dx, y); g.lineTo(dx, y + dh - dw / 2); g.arc(dx + dw / 2, y + dh - dw / 2, dw / 2, Math.PI, 0, true); g.lineTo(dx + dw, y); g.fill();
    dot(g, dx + dw * 0.8, y + dh * 0.42, dw * 0.06, l.of("#ffd97a", 1, far));
    const lx = dx + dw * 1.42, ly = y + dh * 0.86;
    dot(g, lx, ly, dw * 0.13, l.mix.lamp ? "#ffe2a0" : l.of("#e9dcc0", 0.8, far), dw * 0.19);
    glow(g, lx, ly, storey * 0.9, LAMP, 0.55 * l.mix.lamp);
  }
  // The roof, over everything.
  const ry = y + h;
  if (o.along) {
    const inset = w * 0.07;
    tiles(g, l, rng, [[x - eave, ry - eave * 0.5], [x + w + eave, ry - eave * 0.5], [x + w - inset, ry + roof], [x + inset, ry + roof]], o.tile, 0.8, far, tile);
    box(g, x - eave, ry - eave * 0.75, w + eave * 2, eave * 0.32, l.of(o.tile, 0.12, far));
  } else {
    const t = w * 0.1, top = ry + roof + t * 0.9, mid = x + w / 2 + lean;
    for (const s of [-1, 1] as const) {
      const ex = mid + s * (w / 2 + eave), ey = ry - eave * 0.9, k = s === sunny ? 0.95 : 0.36;
      tiles(g, l, rng, [[mid, top], [ex + s * t * 0.5, ey + t * 0.55], [ex, ey - t * 0.35], [mid, top - t * 1.55]], o.tile, k, far, tile);
    }
  }
}

/** Something tall and thin with a pointed hat: a clock tower, or a lighthouse's cousin. */
export function tower(g: G, l: Light, x: number, y: number, w: number, h: number, o: { wall: string; tile: string; far: number; seed: number; clock?: boolean }) {
  const rng = createRng(o.seed), s = l.from, half = (k: number, c: string, a: number) => box(g, k < 0 ? x - w / 2 : x, y, w / 2, h, l.of(c, a, o.far));
  half(-1, o.wall, s < 0 ? 0.9 : 0.4); half(1, o.wall, s > 0 ? 0.9 : 0.4);
  for (let i = 0; i < 60; i++) { const a = rng.range(-0.48, 0.4); box(g, x + a * w, y + rng.next() * h, w * 0.09, w * 0.045, l.of(o.wall, a * s > 0 ? 0.72 : 0.22, o.far, 0.5)); }
  box(g, x - w * 0.6, y + h * 0.7, w * 1.2, w * 0.1, l.of(o.wall, 0.75, o.far)); box(g, x - w * 0.62, y + h, w * 1.24, w * 0.12, l.of(o.wall, 0.95, o.far));
  if (o.clock) {
    const cy = y + h * 0.84, lit = l.mix.lamp > 0.3;
    dot(g, x, cy, w * 0.33, l.of("#8a6a4a", 0.6, o.far)); dot(g, x, cy, w * 0.27, lit ? "#ffeebb" : l.of("#fff8e6", 0.95, o.far));
    if (lit) glow(g, x, cy, w * 1.7, LAMP, 0.6 * l.mix.lamp);
    g.strokeStyle = l.of("#4a3a4a", 0.4, o.far * 0.5); g.lineWidth = w * 0.035; g.beginPath(); g.moveTo(x, cy + w * 0.2); g.lineTo(x, cy); g.lineTo(x + w * 0.13, cy + w * 0.06); g.stroke();
  }
  for (const [dy, ww] of [[0.5, 0.16], [0.25, 0.16]]) pane(g, l, rng, x - (w * ww) / 2, y + h * dy, w * ww, w * 0.34, { far: o.far, arch: true, on: l.mix.lamp });
  const top = y + h + w * 0.12, peak = top + w * 1.5;
  poly(g, [[x - w * 0.68, top], [x, top], [x, peak]], l.of(l.snow ? "#f4f8ff" : o.tile, s < 0 ? 1 : 0.35, o.far));
  poly(g, [[x + w * 0.68, top], [x, top], [x, peak]], l.of(l.snow ? "#f4f8ff" : o.tile, s > 0 ? 1 : 0.35, o.far));
  box(g, x - w * 0.02, peak - w * 0.06, w * 0.04, w * 0.4, l.of("#d8b45c", 0.8, o.far)); dot(g, x, peak + w * 0.34, w * 0.055, l.of("#ffdf86", 1, o.far));
}

/** One block of a big city: its own stone or glass, its own hat, and somebody still up in half the windows. */
export function block(g: G, l: Light, x: number, y: number, w: number, top: number, o: { wall: string; far: number; seed: number; hat?: "tank" | "step" | "spire" | "garden" | "dome" | "flat"; glass?: boolean; cell?: number }) {
  if (!seen(g, x - w * 0.5, x + w * 1.5)) return;
  const rng = createRng(o.seed), s = l.from, h = top - y, side = w * 0.26, sx = s < 0 ? x + w - side : x, k = 0.82 + rng.range(-0.08, 0.08), up = (c: string, a: number) => l.of(c, a, o.far);
  const face = (x0: number, y0: number, ww: number, hh: number) => {
    const f = fade(g, y0 + hh, y0, up(o.wall, k + 0.12), up(o.wall, k), l.of(o.wall, k - 0.25, Math.min(0.94, o.far + 0.22)));
    box(g, x0, y0, ww, hh, f);
    const d = ww * 0.26; box(g, s < 0 ? x0 + ww - d : x0, y0, d, hh, l.of(o.wall, 0.16, o.far, 0.62));
    box(g, x0 - ww * 0.02, y0 + hh - 0.05, ww * 1.04, 0.09, up(l.snow ? "#f4f8ff" : o.wall, 1));
  };
  const c = o.cell ?? 0.34;
  const lights = (x0: number, y0: number, ww: number, hh: number) => {
    const cols = Math.max(2, Math.floor(ww / c)), rows = Math.floor(hh / (c * 1.25)), cw = ww / cols, ch = hh / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const wx = x0 + cw * (i + 0.24), wy = y0 + ch * (j + 0.22), shady = s < 0 ? wx > sx : wx < sx + side, on = rng.next() < l.mix.lamp * 0.52;
      box(g, wx, wy, cw * (o.glass ? 0.8 : 0.52), ch * (o.glass ? 0.72 : 0.58), on ? rng.pick(["#ffd98a", "#ffc46a", "#fff0c0", "#ffb877"]) : l.of(o.glass ? "#a8d4ee" : "#56759e", (shady ? 0.25 : 0.7) + rng.range(-0.12, 0.2), o.far, 0.85));
    }
  };
  face(x, y, w, h); lights(x, y, w, h - c * 0.5);
  const mid = x + w / 2;
  if (o.hat === "step") for (const [ww, hh] of [[0.68, 0.16], [0.4, 0.26]]) { face(mid - (w * ww) / 2, top, w * ww, h * hh); lights(mid - (w * ww) / 2, top, w * ww, h * hh - 0.05); }
  if (o.hat === "step" || o.hat === "spire") {
    const b = top + (o.hat === "step" ? h * 0.26 : 0);
    poly(g, [[mid - w * 0.16, b], [mid, b], [mid, b + w * 1.35]], up("#e8d3a8", s < 0 ? 1 : 0.4)); poly(g, [[mid + w * 0.16, b], [mid, b], [mid, b + w * 1.35]], up("#e8d3a8", s > 0 ? 1 : 0.4));
    if (l.mix.lamp > 0.5) { dot(g, mid, b + w * 1.37, 0.05, "#ff8f7c"); glow(g, mid, b + w * 1.37, 0.5, "#ff7a6a", 0.8); }
  }
  if (o.hat === "dome") { g.save(); g.beginPath(); g.rect(x, top, w, w); g.clip(); dot(g, mid, top, w * 0.36, up("#7fb8a8", 0.45), w * 0.42); dot(g, mid + s * w * 0.08, top, w * 0.24, up("#a9dcc6", 0.95), w * 0.38); g.restore(); box(g, mid - 0.03, top + w * 0.4, 0.06, w * 0.24, up("#d8b45c", 0.8)); }
  if (o.hat === "tank") {
    const tx = x + w * (s < 0 ? 0.32 : 0.68), r = Math.min(0.42, w * 0.2), b = top + r * 0.9;
    for (const q of [-0.7, 0, 0.7]) box(g, tx + q * r - 0.02, top, 0.045, r, up("#5d4a50", 0.4));
    box(g, tx - r, b, r * 2, r * 1.7, up("#a8785c", 0.45)); box(g, s < 0 ? tx - r : tx - r * 0.1, b, r * 1.1, r * 1.7, up("#c79470", 0.9));
    for (const q of [0.35, 0.95, 1.45]) box(g, tx - r * 1.02, b + r * q, r * 2.04, 0.03, up("#5d4a50", 0.3));
    poly(g, [[tx - r * 1.14, b + r * 1.7], [tx + r * 1.14, b + r * 1.7], [tx, b + r * 2.5]], up(l.snow ? "#f4f8ff" : "#7a6470", 0.7));
  }
  if (o.hat === "garden") for (let i = 0; i < 4; i++) leaves(g, l, x + w * (0.16 + i * 0.23), top + 0.14, w * 0.15, { colours: ["#3f7f56", "#5fa352", "#92c654", "#c6e274"], far: o.far, seed: o.seed + i, many: 0.35, leaf: 0.18 });
}

/** A cord slung between two points with things hung along it. */
export function slung(a: Pt, b: Pt, sag: number, n: number): Pt[] {
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag]; });
}
export function lanterns(g: G, l: Light, a: Pt, b: Pt, sag: number, n: number, size: number, colours: string[]) {
  const cord = slung(a, b, sag, n);
  g.strokeStyle = l.of("#7b6470", 0.5); g.lineWidth = 0.016; g.beginPath(); cord.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  cord.slice(1, -1).forEach(([x, y], i) => {
    const c = colours[i % colours.length], on = l.mix.lamp > 0.25;
    dot(g, x, y - size * 1.1, size, on ? css(mix(rgb(c), rgb("#ffc561"), size > 0.15 ? 0.22 : 0.6)) : l.of(c, 0.55), size * 1.15);
    dot(g, x + size * 0.25 * l.from, y - size * 0.9, size * 0.6, on ? (size > 0.15 ? "#ff9a5c" : "#fff0c4") : l.of(c, 1), size * 0.75);
    glow(g, x, y - size, size * 5, LAMP, 0.3 * l.mix.lamp);
  });
}
