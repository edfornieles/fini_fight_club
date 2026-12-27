/** The brushes every landscape is painted with. Everything here is in the scene's own metres, with y going up. */
import { createRng, type RNG } from "../../../game/rng";
import { css, type Light, mix, rgb } from "./light";

export type G = CanvasRenderingContext2D;
export type Pt = [number, number];

const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), u = (x - xi) ** 2 * (3 - 2 * (x - xi)), v = (y - yi) ** 2 * (3 - 2 * (y - yi));
  return (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v) + (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v;
}
export const fbm = (x: number, y: number, n = 4) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * noise(x, y); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; a *= 0.5; } return s; };
/** Noise with corners in it, for rock. */
const sharp = (v: number) => { const i = Math.floor(v), f = v - i; return hash(i, 3.1) * (1 - f) + hash(i + 1, 3.1) * f; };
export const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Something to paint on, on the page or in a worker. */
export const sheet = (w: number, h: number): HTMLCanvasElement | OffscreenCanvas => typeof document === "undefined" ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h });
/** Whether any of this strip is on the canvas. The sharp middle of a flat is painted by the same strokes as the whole of it, so most things can be passed over there. */
export function seen(g: G, x0: number, x1: number) {
  const m = g.getTransform(), a = m.a * x0 + m.e, b = m.a * x1 + m.e;
  return m.b !== 0 || m.c !== 0 || (Math.max(a, b) > 0 && Math.min(a, b) < g.canvas.width);
}
export function poly(g: G, pts: Pt[], fill: string | CanvasGradient) {
  g.fillStyle = fill;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
}
export const box = (g: G, x: number, y: number, w: number, h: number, fill: string | CanvasGradient) => { g.fillStyle = fill; g.fillRect(x, y, w, h); };
export function dot(g: G, x: number, y: number, r: number, fill: string, ry = r, turn = 0) { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, r, ry, turn, 0, 7); g.fill(); }
/** Top colour to bottom colour. */
export function fade(g: G, top: number, bottom: number, ...stops: string[]) {
  const f = g.createLinearGradient(0, top, 0, bottom);
  stops.forEach((s, i) => f.addColorStop(i / Math.max(1, stops.length - 1), s));
  return f;
}
/** Light spilling from something, laid over what is already there. */
export function glow(g: G, x: number, y: number, r: number, colour: string, a: number) {
  if (a <= 0) return;
  const c = rgb(colour), f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, css(c, a)); f.addColorStop(0.3, css(c, a * 0.42)); f.addColorStop(1, css(c, 0));
  g.save();
  g.globalCompositeOperation = "lighter";
  g.fillStyle = f;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.restore();
}

/* ------------------------------------------------------------------ sky */
export function sky(g: G, l: Light, x0: number, x1: number, top: number, horizon: number) {
  const [a, b, c] = l.mix.sky, f = g.createLinearGradient(0, horizon + 19, 0, horizon);
  f.addColorStop(0, a); f.addColorStop(0.52, b); f.addColorStop(1, c);
  g.fillStyle = f;
  g.fillRect(x0, horizon - 30, x1 - x0, top - horizon + 40);
  // The air is brightest on the side the sun is.
  if (!l.starry) { const x = l.from * 4.6; for (const [r, k] of [[22, 0.3], [9, 0.24]]) { const h = g.createRadialGradient(x, horizon + 3.5, 0, x, horizon + 3.5, r), w = rgb(l.mix.cloud[2]); h.addColorStop(0, css(w, k)); h.addColorStop(0.5, css(w, k * 0.4)); h.addColorStop(1, css(w, 0)); g.fillStyle = h; g.fillRect(x - r, horizon + 3.5 - r, r * 2, r * 2); } }
  if (!l.starry) return;
  const rng = createRng(77);
  for (let i = 0; i < 2600 * l.starry; i++) {
    const r = 0.02 + rng.next() ** 6 * 0.075;
    g.globalAlpha = rng.range(0.25, 0.95);
    dot(g, rng.range(x0, x1), horizon + 3 + rng.next() * (top - horizon), r, "#fff8dc");
  }
  g.globalAlpha = 1;
}

/** One heap of cumulus: lit on the sun's side, blue in the belly, melting away underneath. */
export function cloud(g: G, l: Light, x: number, y: number, w: number, seed: number, high = 0.42, clear = 1) {
  const rng = createRng(seed), [belly, body, crown] = l.mix.cloud.map(rgb), tall = w * high, lean = rng.range(-0.12, 0.12);
  const heap = (t: number) => Math.max(0.1, Math.exp(-(((t - lean) / 0.21) ** 2)), 0.66 * Math.exp(-(((t + 0.26) / 0.13) ** 2)), 0.5 * Math.exp(-(((t - 0.29) / 0.12) ** 2))) * Math.sqrt(Math.max(0, 1 - (t * 2) ** 2));
  const lobes: { x: number; y: number; r: number; up: number }[] = [];
  for (let i = 0; i < 96; i++) {
    const t = rng.range(-0.47, 0.47), h = heap(t), up = rng.next() ** 0.75 * h;
    lobes.push({ x: x + t * w, y: y + up * tall, r: w * rng.range(0.05, 0.1) * (1.15 - up * 0.42) * (0.5 + Math.min(1, h * 1.5) * 0.5), up });
  }
  lobes.sort((a, b) => b.up - a.up);
  g.save();
  g.globalAlpha = clear;
  for (const p of lobes) {
    const lit = clamp(p.up * 0.8 + 0.2 + ((p.x - x) / w) * l.from * 0.7 + rng.range(-0.08, 0.08));
    // One billow: a scalloped edge, and a single soft turn from light into shade.
    const f = g.createRadialGradient(p.x + p.r * 0.5 * l.from, p.y + p.r * 0.62, p.r * 0.1, p.x, p.y, p.r * 1.28);
    f.addColorStop(0, css(mix(body, crown, clamp(0.45 + lit)))); f.addColorStop(0.42, css(mix(body, crown, clamp(lit * 1.2)))); f.addColorStop(0.8, css(mix(belly, body, clamp(0.25 + lit * 0.8)))); f.addColorStop(1, css(mix(belly, body, clamp(lit * 0.75 + 0.05))));
    g.fillStyle = f;
    g.beginPath();
    const n = 9 + rng.int(0, 4), turn = rng.range(0, 6);
    for (let k = 0; k < n; k++) { const a = turn + (k / n) * 6.283, d = p.r * rng.range(0.62, 0.8), r = p.r * rng.range(0.26, 0.42), cx = p.x + Math.cos(a) * d, cy = p.y + Math.sin(a) * d * 0.85; g.moveTo(cx + r, cy); g.arc(cx, cy, r, 0, 7); }
    g.moveTo(p.x + p.r * 0.86, p.y);
    g.ellipse(p.x, p.y, p.r * 0.86, p.r * 0.74, 0, 0, 7);
    g.fill();
  }
  // Its foot dissolves into the air.
  for (let i = 0; i < 60; i++) { const t = rng.range(-0.5, 0.5); dot(g, x + t * w, y - w * rng.range(0.02, 0.07), w * rng.range(0.05, 0.14), css(mix(belly, rgb(l.mix.sky[2]), 0.45), 0.16), w * rng.range(0.012, 0.03)); }
  g.restore();
}
/** High thin streaks. */
export function wisps(g: G, l: Light, x0: number, x1: number, y0: number, y1: number, n: number, seed: number) {
  const rng = createRng(seed), c = rgb(l.mix.cloud[2]);
  for (let i = 0; i < n; i++) {
    const x = rng.range(x0, x1), y = rng.range(y0, y1), w = rng.range(2.5, 8);
    for (let k = 0; k < 14; k++) dot(g, x + rng.range(-0.5, 0.5) * w, y + rng.range(-0.16, 0.16) + Math.sin(k) * 0.07, w * rng.range(0.12, 0.32), css(c, 0.055), rng.range(0.03, 0.1), rng.range(-0.06, 0.02));
  }
}

/* ------------------------------------------------------------------ far land */
/** The height of a skyline of hills at x. */
export const ridge = (seed: number, base: number, height: number, step: number) => (x: number) => base + height * (noise(x / step + 50, seed) * 0.7 + noise(x / (step * 0.33) + 50, seed + 5) * 0.23 + noise(x / (step * 0.09) + 50, seed + 9) * 0.07);

export function hill(g: G, x0: number, x1: number, top: (x: number) => number, bottom: number, fill: string | CanvasGradient, step = 0.08) {
  g.beginPath();
  g.moveTo(x0, bottom);
  for (let x = x0; x <= x1; x += step) g.lineTo(x, top(x));
  g.lineTo(x1, bottom);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}

/** Trees far enough away to be only dabs of a round brush, each clump lit on its sunny shoulder. */
export function woods(g: G, l: Light, x0: number, x1: number, top: (x: number) => number, deep: number, o: { colour: string; bright: string; far: number; size: number; seed: number; rows?: number; tip?: string }) {
  const rng = createRng(o.seed), rows = (o.rows ?? 5) * 1.5, n = Math.round(((x1 - x0) / o.size) * rows);
  const trees = Array.from({ length: n }, () => ({ x: rng.range(x0, x1), d: rng.next() })).sort((a, b) => a.d - b.d);
  for (const { x, d } of trees) {
    if (!seen(g, x - o.size * 1.5, x + o.size * 1.5)) { rng.next(); rng.next(); if (rng.next() < 0.75 && !l.snow && o.tip) rng.next(); continue; }
    const y = top(x) - d * deep, r = o.size * rng.range(0.55, 1.35), grove = noise(x * 0.9, d * 4 + o.seed), k = grove * 0.55 + (1 - d) * 0.2 + rng.range(-0.08, 0.1);
    dot(g, x, y, r, l.of(o.colour, k * 0.6, o.far), r * 0.9);
    dot(g, x + r * 0.2 * l.from, y + r * 0.24, r * 0.7, l.of(mix(rgb(o.colour), rgb(o.bright), 0.3 + grove * 0.5), k + 0.3, o.far), r * 0.58);
    if (rng.next() < 0.75) dot(g, x + r * 0.32 * l.from, y + r * 0.46, r * 0.34, l.of(l.snow ? "#f4f9ff" : o.tip && rng.chance(0.5) ? o.tip : o.bright, k + 0.5, o.far), r * 0.22);
  }
}

/** Real rock: a grain of gullies running down from the peaks, one side of each in the sun, snow lying where it can. */
export function mountains(g: G, l: Light, x0: number, x1: number, peaks: { x: number; y: number; w: number }[], base: number, o: { rock: string; sunny: string; far: number; snow: number; seed: number; detail: number }) {
  const height = (x: number) => peaks.reduce((s, p) => { const t = Math.abs(x - p.x) / p.w; return Math.max(s, p.y - (p.y - base) * (t ** 0.86) + (noise(x * 1.3 + o.seed, p.x) - 0.5) * 0.7 * Math.min(1, t * 6) + (noise(x * 5 + o.seed, p.x) - 0.5) * 0.22); }, base - 2);
  const top = Math.max(...peaks.map((p) => p.y)) + 0.6, W = Math.round((x1 - x0) * o.detail), H = Math.round((top - base) * o.detail), c = sheet(W, H);
  const cg = c.getContext("2d") as G, img = cg.createImageData(W, H), px = img.data;
  const tones = [0, 0.3, 0.55, 0.8, 1], rock = tones.map((k) => l.tone(mix(rgb(o.rock), rgb(o.sunny), k), 0.08 + k * 0.92, o.far)), white = tones.map((k) => l.tone(mix(rgb("#c4d6f2"), rgb("#ffffff"), k), 0.25 + k * 0.8, o.far * 0.75));
  const line = o.snow - (l.snow ? 5 : 0), hazy = rgb(l.mix.haze);
  for (let i = 0; i < W; i++) {
    const x = x0 + (i + 0.5) / o.detail;
    if (!seen(g, x - 0.1, x + 0.1)) continue;
    const h = height(x);
    let near = peaks[0], best = -1e9;
    for (const p of peaks) { const v = p.y - (p.y - base) * (Math.abs(x - p.x) / p.w); if (v > best) { best = v; near = p; } }
    for (let j = 0; j < H; j++) {
      const y = base + (j + 0.5) / o.detail; // the picture is upside down, as the canvas is
      if (y > h) break;
      const down = near.y - y, side = (x - near.x) / (0.25 + down * 0.5), bend = (sharp(y * 0.55 + near.x) - 0.5) * 0.9 + (sharp(y * 1.7 + near.x) - 0.5) * 0.35;
      // Buttresses fan out from the summit and split again as they come down; each has a bright face and a dark one.
      let slope = 0;
      for (let q = 0; q < 3; q++) {
        const f = (1.15 + q * 1.5) * (1 + (q ? 0.25 : 0) * Math.floor(down / 2.4)), u = side * f + bend * (q + 1) * 0.42 + (sharp(y * (1.3 + q) + q * 9 + Math.floor(side * f) * 3.7) - 0.5) * 0.5 + near.x * 1.7, t = u - Math.floor(u), top = 0.36 + 0.28 * hash(Math.floor(u), q);
        slope += (t < top ? 1 : -1) * [0.52, 0.32, 0.2][q];
      }
      const lit = clamp(0.47 - slope * -l.from * -0.4 + side * l.from * 0.16 + (noise(x * 9, y * 9) - 0.5) * 0.16), t = Math.min(4, Math.floor(lit * 5));
      const lies = y - line + (fbm(x * 1.7 + 9, y * 1.7, 3) - 0.45) * 3.4 - (slope * l.from > 0 ? 0 : 0.5) > 0;
      const col = mix((lies ? white : rock)[t], hazy, smooth(base + (top - base) * 0.42, base, y) * 0.8), at = (j * W + i) * 4;
      px[at] = col[0] * 255; px[at + 1] = col[1] * 255; px[at + 2] = col[2] * 255; px[at + 3] = clamp((h - y) * o.detail) * 255;
    }
  }
  cg.putImageData(img, 0, 0);
  g.drawImage(c, x0, base, x1 - x0, top - base);
}

/* ------------------------------------------------------------------ water */
/** Water seen from the shore: bands of light and shade that close up towards the horizon, and the sun's path. */
export function water(g: G, l: Light, x0: number, x1: number, far: number, near: number, o: { deep: string; mid: string; shine: number; seed: number }) {
  const s = l.mix.sky.map(rgb), at = (c: string, k: number, up: number) => css(mix(l.tone(c, k), s[2], up));
  g.fillStyle = fade(g, far, near, at(o.mid, 0.95, 0.55), at(o.mid, 0.8, 0.2), at(o.deep, 0.62, 0.05));
  g.fillRect(x0, near, x1 - x0, far - near);
  const rng = createRng(o.seed), n = (x1 - x0) * 34;
  for (let i = 0; i < n; i++) {
    const d = rng.next() ** 1.7, y = far - d * (far - near) - 0.01, x = rng.range(x0, x1), w = (0.1 + d * 1.1) * rng.range(0.4, 1.3), h = 0.006 + d * 0.035, path = Math.exp(-(((x - o.shine) / (1.2 + d * 2.4)) ** 2));
    if (rng.next() < 0.16 + path * 0.65) dot(g, x, y, w * 0.6, css(mix(s[2], rgb(l.mix.cloud[2]), 0.7), 0.25 + path * 0.5), h);
    else dot(g, x, y, w, rng.chance(0.5) ? l.of(o.deep, 0.4, 0, 0.2) : css(mix(l.tone(o.mid, 1), s[1], 0.4), 0.28), h * 1.2);
  }
}

/* ------------------------------------------------------------------ growing things */
/** A bush or a crown of leaves, close enough to see them. */
export function leaves(g: G, l: Light, x: number, y: number, r: number, o: { colours: [string, string, string, string]; far?: number; seed: number; flat?: number; leaf?: number; blooms?: string[]; many?: number }) {
  if (!seen(g, x - r * 1.4, x + r * 1.4)) return;
  const rng = createRng(o.seed), flat = o.flat ?? 0.85, leaf = (o.leaf ?? 0.12) * r, n = Math.round(260 * (o.many ?? 1)), far = o.far ?? 0;
  const lobes = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.283 + rng.range(-0.3, 0.3); return [Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.5 * flat, r * rng.range(0.38, 0.55)]; });
  lobes.push([0, 0, r * 0.7]);
  for (const [lx, ly, lr] of lobes) dot(g, x + lx, y + ly, lr * 0.95, l.of(o.colours[0], 0.12, far), lr * 0.9 * flat);
  const bits = Array.from({ length: n }, () => {
    const [lx, ly, lr] = rng.pick(lobes), a = rng.range(0, 6.283), d = Math.sqrt(rng.next()) * lr * 1.06, px = lx + Math.cos(a) * d, py = ly + Math.sin(a) * d * flat;
    return { px, py, a, lit: clamp(((Math.sin(a) * 0.7 + Math.cos(a) * l.from * 0.5) * d) / lr * 0.45 + (py / r) * 0.38 + (px / r) * l.from * 0.18 + 0.34 + rng.range(-0.13, 0.13)) };
  }).sort((p, q) => p.lit - q.lit);
  for (const b of bits) {
    const c = o.colours[Math.min(3, Math.floor(b.lit * 4.4))], white = l.snow && b.lit > 0.5;
    dot(g, x + b.px, y + b.py, leaf * rng.range(0.8, 1.25), l.of(white ? "#f6faff" : c, 0.12 + b.lit * 1.05, far), leaf * rng.range(0.4, 0.62), b.a + rng.range(-0.8, 0.8));
  }
  if (o.blooms && !l.snow) for (let i = 0; i < n * 0.16; i++) {
    const [lx, ly, lr] = rng.pick(lobes), a = rng.range(0, 6.283), d = Math.sqrt(rng.next()) * lr, up = clamp(0.62 + ((ly + Math.sin(a) * d) / r) * 0.4);
    dot(g, x + lx + Math.cos(a) * d, y + ly + Math.sin(a) * d * flat, leaf * 0.62, l.of(rng.pick(o.blooms), up, far));
  }
}

/** A fir: boughs that sweep down and out, tip over tip, darkest near the trunk. */
export function fir(g: G, l: Light, x: number, y: number, h: number, o: { colours: [string, string, string]; far?: number; seed: number }) {
  if (!seen(g, x - h * 0.4, x + h * 0.4)) return;
  const rng = createRng(o.seed), far = o.far ?? 0, tiers = h > 2 ? 15 : 8, half = (t: number) => h * (0.2 * (1 - t) ** 0.9 + 0.008), tone = o.colours.map(rgb);
  box(g, x - h * 0.016, y, h * 0.032, h * 0.2, l.of("#7a5640", 0.35, far));
  const sprig = (px: number, py: number, len: number, a: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + Math.cos(a - 0.5) * len * 0.6, py + Math.sin(a - 0.5) * len * 0.6, px + Math.cos(a) * len, py + Math.sin(a) * len); g.quadraticCurveTo(px + Math.cos(a + 0.75) * len * 0.55, py + Math.sin(a + 0.75) * len * 0.55, px, py); g.fill(); };
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), cy = y + h * (0.12 + t * 0.82), w = half(t) * rng.range(0.88, 1.12), deep = (h / tiers) * 1.25, n = Math.round((h > 2 ? 62 : 16) * (1 - t * 0.7));
    for (let k = 0; k < n; k++) {
      const row = k / n, s = rng.range(-1, 1) * (0.72 + row * 0.28), lit = clamp(0.2 + row * 0.34 + s * l.from * 0.3 + rng.range(-0.16, 0.18)), px = x + s * w * 0.86, py = cy - Math.abs(s) ** 1.5 * deep * 0.75 + (row - 0.5) * deep * 0.5;
      const c = lit < 0.5 ? mix(tone[0], tone[1], lit * 2) : mix(tone[1], tone[2], lit * 2 - 1), white = l.snow && row > 0.55 && rng.next() < 0.7;
      sprig(px, py, deep * rng.range(0.6, 1), -Math.PI / 2 + s * 0.95 + rng.range(-0.2, 0.2), l.of(white ? "#f6faff" : c, 0.12 + lit, far));
    }
  }
  sprig(x, y + h * 0.9, h * 0.1, Math.PI / 2, l.of(l.snow ? "#f6faff" : o.colours[2], 0.7, far));
}

/** Faint strokes of a dry brush over everything painted so far, so no patch of colour is ever quite flat. */
export function drybrush(g: G, x0: number, x1: number, y0: number, y1: number, n: number, seed: number, long = 0.5, slant = 0.12, strength = 0.05) {
  const rng = createRng(seed);
  g.save();
  g.globalCompositeOperation = "source-atop";
  for (let i = 0; i < n; i++) {
    g.globalAlpha = strength * rng.range(0.4, 1);
    dot(g, rng.range(x0, x1), rng.range(y0, y1), long * rng.range(0.4, 1.3), rng.chance(0.55) ? "#fff6e0" : "#27306b", long * rng.range(0.03, 0.09), slant + rng.range(-0.25, 0.25));
  }
  g.restore();
}
export const wobble = (rng: RNG, k: number) => rng.range(-k, k);
