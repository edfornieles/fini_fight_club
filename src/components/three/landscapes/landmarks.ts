/** The things a city is known by, drawn from their outlines, and the street furniture that goes with them. */
import { createRng } from "../../../game/rng";
import { box, clamp, dot, fade, type G, glow, leaves, poly, type Pt, seen } from "./brush";
import { pane } from "./buildings";
import { css, type Light, mix, rgb } from "./light";

export const WARM = "#ffc765";
const lit = (l: Light) => l.mix.lamp > 0.25;

/** Anything as wide on one side as the other: its outline from the bottom up as [half its width, height], sunny on one side and shaded on the other. */
export function turned(g: G, l: Light, x: number, y: number, size: number, outline: Pt[], colour: string, far: number, sunny = 0.95, shady = 0.36) {
  for (const s of [-1, 1]) {
    const k = s === l.from ? sunny : shady;
    poly(g, [[x, y + outline[0][1] * size], ...outline.map(([w, h]): Pt => [x + s * w * size, y + h * size]), [x, y + outline[outline.length - 1][1] * size]], l.of(colour, k, far));
  }
  // A softer band where the light turns.
  poly(g, [...outline.map(([w, h]): Pt => [x - w * 0.28 * size, y + h * size]), ...[...outline].reverse().map(([w, h]): Pt => [x + w * 0.28 * size, y + h * size])], l.of(colour, (sunny + shady) / 2, far, 0.6));
}
const line = (g: G, pts: Pt[], width: number, colour: string) => { g.strokeStyle = colour; g.lineWidth = width; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const dome = (w: number, h0: number, h: number, n = 9): Pt[] => Array.from({ length: n }, (_, i) => { const a = (i / (n - 1)) * 1.45; return [w * Math.cos(a), h0 + h * Math.sin(a)]; });
const spark = (g: G, l: Light, x: number, y: number, r: number, c = "#ffe0a0") => { if (!lit(l)) return; dot(g, x, y, r, c); glow(g, x, y, r * 6, WARM, 0.5 * l.mix.lamp); };
/** Rows of lit windows up something tall. */
function windows(g: G, l: Light, x: number, y: number, w: number, h: number, cols: number, rows: number, far: number, seed: number, glass = "#6f93b8") {
  const rng = createRng(seed), cw = w / cols, ch = h / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) box(g, x - w / 2 + cw * (i + 0.2), y + ch * (j + 0.2), cw * 0.6, ch * 0.6, rng.next() < l.mix.lamp * 0.6 ? rng.pick(["#ffd98a", "#ffc46a", "#fff0c0"]) : l.of(glass, (i + 0.5) / cols > 0.5 === l.from > 0 ? 0.75 : 0.3, far, 0.8));
}

/* ------------------------------------------------------------------ London */
export function clockTower(g: G, l: Light, x: number, y: number, h: number, far: number) {
  const s = h / 10, stone = "#e6c08c";
  turned(g, l, x, y, s, [[0.72, 0], [0.72, 6.1], [0.86, 6.2], [0.86, 7.9], [0.92, 8]], stone, far);
  for (const k of [-0.5, -0.25, 0, 0.25, 0.5]) box(g, x + (k - 0.045) * s, y + 0.3 * s, 0.09 * s, 5.6 * s, l.of("#a9805c", 0.35, far, 0.7));
  for (let i = 1; i < 6; i++) box(g, x - 0.74 * s, y + i * s, 1.48 * s, 0.07 * s, l.of("#f6dcae", 0.9, far, 0.8));
  dot(g, x, y + 7.05 * s, 0.7 * s, l.of("#c79a4e", 0.8, far)); dot(g, x, y + 7.05 * s, 0.6 * s, lit(l) ? "#fff3cf" : l.of("#fffaf0", 1, far));
  if (lit(l)) glow(g, x, y + 7.05 * s, 3 * s, WARM, 0.6 * l.mix.lamp);
  line(g, [[x, y + 7.5 * s], [x, y + 7.05 * s], [x + 0.32 * s, y + 6.9 * s]], 0.09 * s, l.of("#3a3550", 0.5, far * 0.5));
  turned(g, l, x, y, s, [[0.8, 8], [0.62, 8.5], [0.62, 8.95], [0.7, 9], [0.12, 10.4], [0.03, 11.1]], "#5f7f86", far);
  box(g, x - 0.5 * s, y + 8.52 * s, s, 0.34 * s, lit(l) ? "#ffd98a" : l.of("#d8b45c", 0.8, far));
}
/** A long gothic roofline, all pinnacles. */
export function parliament(g: G, l: Light, x0: number, x1: number, y: number, h: number, far: number) {
  box(g, x0, y, x1 - x0, h, fade(g, y + h, y, l.of("#e8c594", 0.85, far), l.of("#c79c74", 0.55, far)));
  poly(g, [[x0, y + h], [x1, y + h], [x1 - h * 0.12, y + h * 1.28], [x0 + h * 0.12, y + h * 1.28]], l.of("#66808c", 0.7, far));
  windows(g, l, (x0 + x1) / 2, y + h * 0.12, x1 - x0, h * 0.75, Math.round((x1 - x0) / 0.2), 3, far, 12, "#7f7a86");
  for (let x = x0; x <= x1; x += 0.42) turned(g, l, x, y, 1, [[0.06, 0], [0.06, h * 1.12], [0, h * 1.42]], "#edcd9c", far);
}
export function towerBridge(g: G, l: Light, x: number, y: number, s: number, far: number) {
  const stone = "#dcc6b0", blue = "#6fb4d6";
  for (const k of [-1, 1]) {
    const tx = x + k * 1.7 * s;
    line(g, Array.from({ length: 9 }, (_, i): Pt => [tx + k * (0.4 + i * 0.36) * s, y + (2.1 - 1.75 * Math.sin((i / 8) * 1.57)) * s]), 0.12 * s, l.of(blue, 0.8, far));
    for (let i = 1; i < 8; i++) line(g, [[tx + k * (0.4 + i * 0.36) * s, y + (2.1 - 1.75 * Math.sin((i / 8) * 1.57)) * s], [tx + k * (0.4 + i * 0.36) * s, y + 0.3 * s]], 0.03 * s, l.of("#eaf4f8", 0.8, far));
  }
  box(g, x - 4.9 * s, y + 0.18 * s, 9.8 * s, 0.17 * s, l.of(blue, 0.75, far)); box(g, x - 4.9 * s, y + 0.33 * s, 9.8 * s, 0.05 * s, l.of("#fff4e6", 0.95, far));
  for (const h of [2.35, 2.65]) box(g, x - 1.5 * s, y + h * s, 3 * s, 0.14 * s, l.of(blue, 0.85, far));
  for (const k of [-1, 1]) {
    const tx = x + k * 1.7 * s;
    turned(g, l, tx, y, s, [[0.56, -0.9], [0.56, 0.15], [0.44, 0.2], [0.44, 3.1], [0.52, 3.15], [0.4, 3.3], [0.06, 4.4], [0, 4.7]], stone, far);
    turned(g, l, tx, y, s, [[0.46, 3.2], [0.05, 4.4], [0, 4.6]], "#6b8796", far);
    for (const q of [-0.44, 0.44]) turned(g, l, tx + q * s, y, s, [[0.09, 0.2], [0.09, 3.35], [0, 3.9]], "#efdcc4", far);
    windows(g, l, tx, y + 0.9 * s, 0.56 * s, 2 * s, 2, 4, far, 7 + k);
  }
}
export function greatDome(g: G, l: Light, x: number, y: number, s: number, far: number, stone = "#f0e3d0", cap = "#9db8be") {
  turned(g, l, x, y, s, [[1.5, 0], [1.5, 0.8], [0.86, 0.85], [0.86, 1.7], [0.94, 1.75]], stone, far);
  for (let i = -4; i <= 4; i++) box(g, x + (i * 0.19 - 0.03) * s, y + 0.95 * s, 0.06 * s, 0.7 * s, l.of("#a99686", 0.4, far, 0.7));
  turned(g, l, x, y, s, dome(0.84, 1.8, 1.05), cap, far);
  turned(g, l, x, y, s, [[0.16, 2.8], [0.16, 3.15], [0.2, 3.18], [0.03, 3.45], [0.02, 3.8]], "#e8c878", far);
}
export function gherkin(g: G, l: Light, x: number, y: number, h: number, far: number) {
  const w = h * 0.15, edge = (t: number) => w * (0.78 + 0.34 * Math.sin(t * 2.3)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.55) / 0.45) ** 2.4)), outline = Array.from({ length: 19 }, (_, i): Pt => [edge(i / 18), (i / 18) * h]);
  turned(g, l, x, y, 1, outline, "#86b4cc", far);
  g.save(); g.beginPath(); outline.forEach(([a, b], i) => (i ? g.lineTo(x + a, y + b) : g.moveTo(x + a, y + b))); [...outline].reverse().forEach(([a, b]) => g.lineTo(x - a, y + b)); g.clip();
  for (let i = -12; i < 16; i++) for (const k of [-1, 1]) line(g, [[x - w * 1.4 * k, y + (i / 14) * h], [x + w * 1.4 * k, y + (i / 14 + 0.34) * h]], h * 0.007, l.of("#e6f3f8", 0.85, far, 0.7));
  g.restore();
}
export const spike = (g: G, l: Light, x: number, y: number, h: number, w: number, far: number, colour = "#b7d3e2") => { turned(g, l, x, y, 1, [[w, 0], [w * 0.07, h * 0.96], [w * 0.02, h]], colour, far); windows(g, l, x, y + h * 0.05, w * 0.9, h * 0.6, 4, 16, far, 5, "#8fb5cc"); };

/* ------------------------------------------------------------------ New York */
export function deco(g: G, l: Light, x: number, y: number, h: number, far: number, crown: "steps" | "fan") {
  const s = h / 10, stone = crown === "steps" ? "#e3c9b0" : "#dcd6d8";
  turned(g, l, x, y, s, [[1.35, 0], [1.35, 2.2], [1.08, 2.25], [1.08, 3.6], [0.84, 3.65], [0.84, 7.2], [0.68, 7.25], [0.68, 7.8]], stone, far);
  windows(g, l, x, y + 0.2 * s, 1.5 * s, 7.2 * s, 7, 26, far, crown === "steps" ? 3 : 4);
  if (crown === "steps") { turned(g, l, x, y, s, [[0.5, 7.8], [0.5, 8.2], [0.32, 8.25], [0.32, 8.8], [0.16, 9.1], [0.05, 9.2], [0.03, 10.6]], lit(l) ? "#ffe2ae" : "#efdcc8", lit(l) ? far * 0.4 : far); spark(g, l, x, y + 8.5 * s, 0.1 * s); }
  else {
    turned(g, l, x, y, s, [[0.68, 7.8], [0.62, 8.3], [0.46, 8.9], [0.24, 9.5], [0.06, 9.9], [0.02, 11.2]], "#d9e2ea", far);
    for (let i = 0; i < 4; i++) { const r = (0.56 - i * 0.13) * s; g.strokeStyle = lit(l) ? "#ffe9b0" : l.of("#8f9fb4", 0.6, far); g.lineWidth = 0.055 * s; g.beginPath(); g.arc(x, y + (7.85 + i * 0.5) * s, r, 0.15, 2.99); g.stroke(); }
  }
}
/** Two stone arches and a harp of cables, going right across the picture. */
export function cableBridge(g: G, l: Light, x: number, y: number, s: number, far: number) {
  const road = y + 1.55 * s, top = y + 4.7 * s, gap = 5.4 * s, stone = "#d2ab8c", sag = (t: number) => road + 0.3 * s + (top - road - 0.5 * s) * (2 * t - 1) ** 2;
  const wire = l.of("#f3e4d4", 0.75, far, 0.85);
  for (let m = -3; m < 3; m++) {
    const a = x + (m * 2 - 1) * gap, b = a + gap * 2;
    line(g, Array.from({ length: 25 }, (_, i): Pt => [a + ((b - a) * i) / 24, sag(i / 24)]), 0.09 * s, wire);
    for (let i = 1; i < 30; i++) line(g, [[a + ((b - a) * i) / 30, sag(i / 30)], [a + ((b - a) * i) / 30, road]], 0.022 * s, wire);
    for (const [q, d] of [[a, 1], [b, -1]]) for (let i = 1; i < 8; i++) line(g, [[q, top - 0.3 * s], [q + d * i * 0.52 * s, road]], 0.018 * s, wire);
    if (lit(l)) for (let i = 1; i < 16; i++) { dot(g, a + ((b - a) * i) / 16, sag(i / 16), 0.07 * s, "#ffeaba"); glow(g, a + ((b - a) * i) / 16, sag(i / 16), 0.4 * s, WARM, 0.5 * l.mix.lamp); }
  }
  box(g, x - 7 * gap, road - 0.16 * s, 14 * gap, 0.26 * s, l.of("#8f7f8c", 0.6, far)); box(g, x - 7 * gap, road + 0.1 * s, 14 * gap, 0.05 * s, l.of("#f0d8c0", 0.9, far));
  for (let m = -3; m <= 3; m++) {
    const tx = x + (m * 2 + 1) * gap;
    turned(g, l, tx, y, s, [[1.08, -1.6], [1.0, 1.5], [0.92, 1.6], [0.92, 4.55], [1.04, 4.6], [1.04, 4.85], [0.9, 4.95]], stone, far, 0.95, 0.5);
    for (const k of [-0.43, 0.43]) { g.fillStyle = css(mix(rgb(l.mix.sky[1]), rgb(l.mix.haze), 0.6)); g.beginPath(); g.moveTo(tx + (k - 0.27) * s, road + 0.12 * s); g.lineTo(tx + (k - 0.27) * s, y + 3.4 * s); g.quadraticCurveTo(tx + (k - 0.24) * s, y + 3.9 * s, tx + k * s, y + 4.15 * s); g.quadraticCurveTo(tx + (k + 0.24) * s, y + 3.9 * s, tx + (k + 0.27) * s, y + 3.4 * s); g.lineTo(tx + (k + 0.27) * s, road + 0.12 * s); g.fill(); }
    const rng = createRng(80 + m); for (let i = 0; i < 60; i++) { const a = rng.pick([-0.83, 0, 0.83]) + rng.range(-0.1, 0.1); box(g, tx + a * s, y + rng.range(-0.8, 4.5) * s, 0.16 * s, 0.06 * s, l.of("#a57f6c", rng.range(0.3, 0.9), far, 0.5)); }
  }
}

/* ------------------------------------------------------------------ Shanghai */
export function pearlTower(g: G, l: Light, x: number, y: number, h: number, far: number) {
  const s = h / 10, ball = (cy: number, r: number) => { const f = g.createRadialGradient(x + r * 0.4 * l.from, cy + r * 0.45, r * 0.05, x, cy, r); f.addColorStop(0, l.of("#ffd3e2", 1, far * 0.7)); f.addColorStop(0.5, l.of("#e87fa6", 0.8, far)); f.addColorStop(1, l.of("#a94f86", 0.45, far)); g.fillStyle = f; g.beginPath(); g.arc(x, cy, r, 0, 7); g.fill(); if (lit(l)) { for (let i = 0; i < 22; i++) { const a = i * 2.4, d = r * Math.sqrt(i / 22) * 0.92; dot(g, x + Math.cos(a) * d, cy + Math.sin(a) * d, r * 0.045, "#ffd9ea"); } glow(g, x, cy, r * 2.4, "#ff7fb8", 0.55 * l.mix.lamp); } };
  for (const k of [-1, 1]) line(g, [[x + k * 1.35 * s, y], [x + k * 0.2 * s, y + 2.9 * s]], 0.2 * s, l.of("#c9c4d4", k === l.from ? 0.9 : 0.45, far));
  for (const k of [-0.26, 0, 0.26]) box(g, x + (k - 0.09) * s, y, 0.18 * s, 6.6 * s, l.of("#dcd6e2", k * l.from > 0 ? 0.95 : k ? 0.45 : 0.7, far));
  ball(y + 2.6 * s, 0.95 * s); for (const q of [4, 4.55, 5.1, 5.65]) dot(g, x, y + q * s, 0.17 * s, l.of("#e87fa6", 0.8, far)); ball(y + 6.55 * s, 0.66 * s);
  turned(g, l, x, y, s, [[0.14, 7.1], [0.12, 8], [0.05, 8.1], [0.02, 10.6]], "#dcd6e2", far); ball(y + 7.9 * s, 0.2 * s);
}
/** Turns as it climbs. */
export function twist(g: G, l: Light, x: number, y: number, h: number, far: number) {
  const w = h * 0.105, outline = Array.from({ length: 15 }, (_, i): Pt => [w * (1 - (i / 14) * 0.45 + Math.sin(i * 0.9) * 0.03), (i / 14) * h]);
  turned(g, l, x, y, 1, outline, "#9cc6dc", far);
  line(g, Array.from({ length: 30 }, (_, i): Pt => { const t = i / 29; return [x + w * (1 - t * 0.45) * (0.75 - t * 1.4), y + t * h]; }), h * 0.012, l.of("#eefaff", 1, far * 0.6));
  for (let i = 1; i < 34; i++) { const t = i / 34; box(g, x - w * (1 - t * 0.45) * 0.95, y + t * h, w * (1 - t * 0.45) * 1.9, h * 0.004, lit(l) ? css(rgb("#ffe6b0"), 0.55) : l.of("#e6f5fb", 0.8, far, 0.5)); }
  poly(g, [[x - w * 0.57, y + h - 0.01], [x + w * 0.57, y + h - 0.01], [x + w * 0.5, y + h * 1.035]], l.of("#cfe7f2", 0.95, far));
}
/** The one with a window in the sky. */
export function opener(g: G, l: Light, x: number, y: number, h: number, far: number) {
  const w = h * 0.1; turned(g, l, x, y, 1, [[w, 0], [w * 0.96, h * 0.5], [w * 0.72, h]], "#86aed0", far);
  poly(g, [[x - w * 0.42, y + h * 0.88], [x + w * 0.42, y + h * 0.88], [x + w * 0.52, y + h * 0.97], [x - w * 0.52, y + h * 0.97]], css(mix(rgb(l.mix.sky[1]), rgb(l.mix.sky[2]), 0.4))); windows(g, l, x, y, w * 1.5, h * 0.84, 5, 24, far, 9, "#b4d4e8");
}
export function pagodaTower(g: G, l: Light, x: number, y: number, h: number, far: number) {
  const o: Pt[] = []; for (let i = 0; i < 10; i++) { const w = h * (0.095 - i * 0.0042), a = i / 10 * h * 0.9; o.push([w, a], [w * 0.97, a + h * 0.08], [w * 1.16, a + h * 0.088]); } o.push([h * 0.03, h * 0.93], [h * 0.006, h * 1.08]);
  turned(g, l, x, y, 1, o, "#d8cfc0", far); windows(g, l, x, y, h * 0.14, h * 0.86, 5, 26, far, 15);
}
/** A sweeping tiled roof with turned-up corners, on red posts. */
export function pavilion(g: G, l: Light, x: number, y: number, s: number, far: number, floors = 2) {
  for (let f = 0; f < floors; f++) {
    const w = s * (1.25 - f * 0.34), b = y + f * s * 1.05;
    box(g, x - w * 0.78, b, w * 1.56, s * 0.7, lit(l) ? fade(g, b + s * 0.7, b, "#ffdf9c", "#ffb35c") : l.of("#f3dcb4", 0.7, far));
    for (let i = 0; i <= 6; i++) box(g, x + (i / 6 - 0.5) * w * 1.56 - s * 0.035, b, s * 0.07, s * 0.7, l.of("#b9483e", 0.6, far));
    if (lit(l)) glow(g, x, b + s * 0.3, w * 1.7, WARM, 0.45 * l.mix.lamp);
    const roof = (dy: number, c: string, k: number) => { g.fillStyle = l.of(c, k, far); g.beginPath(); g.moveTo(x - w * 1.24, b + s * (0.86 + dy)); g.quadraticCurveTo(x - w * 0.82, b + s * (0.6 + dy), x, b + s * (0.62 + dy)); g.quadraticCurveTo(x + w * 0.82, b + s * (0.6 + dy), x + w * 1.24, b + s * (0.86 + dy)); g.quadraticCurveTo(x + w * 0.7, b + s * (0.86 + dy), x + w * 0.42, b + s * (1.24 + dy)); g.lineTo(x - w * 0.42, b + s * (1.24 + dy)); g.quadraticCurveTo(x - w * 0.7, b + s * (0.86 + dy), x - w * 1.24, b + s * (0.86 + dy)); g.fill(); };
    roof(-0.03, "#4f4a5c", 0.15); roof(0.02, l.snow ? "#f4f8ff" : "#6f7c80", 0.8);
    for (let i = -7; i <= 7; i++) line(g, [[x + i * w * 0.052, b + s * 1.22], [x + i * w * 0.125, b + s * (0.7 + Math.abs(i / 7) ** 2 * 0.1)]], s * 0.022, l.of("#4f5a60", 0.35, far, 0.6));
    box(g, x - w * 0.46, b + s * 1.2, w * 0.92, s * 0.08, l.of("#9aa5a4", 0.8, far));
  }
}

/* ------------------------------------------------------------------ Berlin */
export function televisionTower(g: G, l: Light, x: number, y: number, h: number, far: number) {
  const s = h / 10; turned(g, l, x, y, s, [[0.34, 0], [0.16, 2], [0.11, 6.4]], "#e2dcdc", far);
  const r = 0.52 * s, cy = y + 6.75 * s, f = g.createRadialGradient(x + r * 0.4 * l.from, cy + r * 0.4, r * 0.05, x, cy, r); f.addColorStop(0, l.of("#ffffff", 1, far * 0.5)); f.addColorStop(0.45, l.of("#c3cdd8", 0.85, far)); f.addColorStop(1, l.of("#8290a6", 0.45, far)); g.fillStyle = f; g.beginPath(); g.arc(x, cy, r, 0, 7); g.fill();
  box(g, x - r, cy - r * 0.12, r * 2, r * 0.2, lit(l) ? "#ffe2a0" : l.of("#5f6f88", 0.6, far)); if (lit(l)) glow(g, x, cy, r * 2.6, WARM, 0.4 * l.mix.lamp);
  turned(g, l, x, y, s, [[0.13, 7.25], [0.1, 8]], "#d6d0d2", far); for (let i = 0; i < 6; i++) turned(g, l, x, y, s, [[0.075 - i * 0.008, 8 + i * 0.42], [0.07 - i * 0.008, 8.42 + i * 0.42]], i % 2 ? "#fff4ee" : "#e2604f", far);
  if (l.mix.lamp > 0.5) { dot(g, x, y + 10.55 * s, 0.05, "#ff8f7c"); glow(g, x, y + 10.55 * s, 0.5, "#ff7a6a", 0.8); }
}
export function gate(g: G, l: Light, x: number, y: number, s: number, far: number) {
  const stone = "#ecd6ae"; box(g, x - 2 * s, y, 4 * s, 1.7 * s, l.of("#9c7f6c", 0.25, far)); if (lit(l)) glow(g, x, y + 0.6 * s, 3 * s, WARM, 0.6 * l.mix.lamp);
  for (let i = 0; i < 6; i++) turned(g, l, x + (i - 2.5) * 0.7 * s, y, s, [[0.17, 0], [0.12, 0.1], [0.11, 1.55], [0.17, 1.7]], stone, far);
  box(g, x - 2.05 * s, y + 1.7 * s, 4.1 * s, 0.42 * s, l.of(stone, 0.85, far)); box(g, x - 2.15 * s, y + 2.1 * s, 4.3 * s, 0.1 * s, l.of("#fff0cc", 1, far)); box(g, x - 1.25 * s, y + 2.2 * s, 2.5 * s, 0.36 * s, l.of(stone, 0.75, far));
  const c = l.of("#6fa592", 0.7, far); for (let i = 0; i < 4; i++) { dot(g, x + (i * 0.26 - 0.55) * s, y + 2.82 * s, 0.13 * s, c, 0.09 * s); line(g, [[x + (i * 0.26 - 0.48) * s, y + 2.85 * s], [x + (i * 0.26 - 0.42) * s, y + 3.02 * s]], 0.07 * s, c); for (const q of [-0.08, 0.07]) line(g, [[x + (i * 0.26 - 0.55 + q) * s, y + 2.8 * s], [x + (i * 0.26 - 0.55 + q) * s, y + 2.56 * s]], 0.035 * s, c); }
  dot(g, x + 0.62 * s, y + 2.75 * s, 0.17 * s, c); line(g, [[x + 0.62 * s, y + 2.75 * s], [x + 0.62 * s, y + 3.35 * s]], 0.1 * s, c); line(g, [[x + 0.45 * s, y + 3.32 * s], [x + 0.62 * s, y + 3.1 * s], [x + 0.84 * s, y + 3.32 * s]], 0.06 * s, c);
}
/** A yellow train on its brick arches. */
export function viaduct(g: G, l: Light, x0: number, x1: number, y: number, h: number, far: number) {
  const step = h * 0.92, brick = "#c47a62", through = (x: number) => { g.save(); g.globalCompositeOperation = "destination-out"; g.fillStyle = "#000"; g.beginPath(); g.moveTo(x - step * 0.36, y); g.lineTo(x - step * 0.36, y + h * 0.42); g.arc(x, y + h * 0.42, step * 0.36, Math.PI, 0, true); g.lineTo(x + step * 0.36, y); g.fill(); g.restore(); };
  const back = l.of(brick, 0.68, far), rng = createRng(66);
  box(g, x0, y, x1 - x0, h, fade(g, y + h, y, l.of(brick, 0.85, far), back));
  for (let i = 0; i < (x1 - x0) * 34; i++) box(g, rng.range(x0, x1), y + rng.next() * h, 0.13, 0.045, l.of(rng.pick(["#d9947a", "#a9604f", "#e3a588"]), rng.range(0.4, 0.95), far, 0.6));
  for (let x = x0 + step / 2; x < x1; x += step) { dot(g, x, y + h * 0.42, step * 0.42, l.of("#efc3a0", 0.85, far)); box(g, x - step * 0.42, y, step * 0.84, h * 0.42, l.of("#efc3a0", 0.7, far)); through(x); box(g, x - step * 0.36, y, step * 0.07, h * 0.42, l.of("#8f5548", 0.2, far)); }
  box(g, x0, y + h, x1 - x0, h * 0.09, l.of("#f0d2b4", 0.95, far)); for (let x = x0; x < x1; x += 0.3) box(g, x, y + h * 1.09, 0.04, h * 0.13, l.of("#4f6f66", 0.5, far)); box(g, x0, y + h * 1.2, x1 - x0, 0.035, l.of("#4f6f66", 0.6, far));
}
/** Three yellow carriages, `h` being how tall the viaduct under them is. */
export function train(g: G, l: Light, x: number, y: number, h: number, far: number) {
  for (let i = 0; i < 3; i++) { const w = h * 1.55, tx = x + i * (w + 0.06), b = y + h * 1.12, t = h * 0.62; g.fillStyle = fade(g, b + t, b, l.of("#ffd84d", 1, far), l.of("#f0b03a", 0.65, far)); g.beginPath(); g.roundRect(tx, b, w, t, t * 0.16); g.fill(); box(g, tx, b + t * 0.92, w, t * 0.1, l.of(l.snow ? "#f4f8ff" : "#e2dccc", 0.9, far)); for (let k = 0; k < 5; k++) box(g, tx + w * (0.06 + k * 0.185), b + t * 0.4, w * 0.13, t * 0.36, lit(l) ? "#fff0c0" : l.of("#5f7f9c", 0.6, far)); box(g, tx, b + t * 0.2, w, t * 0.06, l.of("#c9703c", 0.6, far)); if (lit(l)) glow(g, tx + w / 2, b + t * 0.5, w * 0.8, WARM, 0.4 * l.mix.lamp); }
}

/* ------------------------------------------------------------------ Los Angeles */
export function palm(g: G, l: Light, x: number, y: number, h: number, seed: number, far = 0) {
  if (!seen(g, x - h * 0.45, x + h * 0.45)) return;
  const rng = createRng(seed), lean = rng.range(-0.08, 0.08) * h, r = h * 0.18, tx = x + lean, ty = y + h;
  for (const [w, k, off] of [[0.03, 0.3, 0], [0.013, 0.85, 0.007 * l.from]]) { g.strokeStyle = l.of("#a57c62", k, far); g.lineWidth = w * h * (h > 5 ? 0.8 : 1); g.beginPath(); g.moveTo(x + off * h, y); g.quadraticCurveTo(x + off * h - lean * 0.2, y + h * 0.6, tx + off * h, ty); g.stroke(); }
  for (let i = 0; i < 26; i++) {
    const a = -0.5 + (i * 2.399) % 4.15, len = r * rng.range(0.8, 1.1), dx = Math.cos(a), k = clamp(0.32 + Math.sin(a) * 0.3 + dx * l.from * 0.28 + i * 0.008), ex = tx + dx * len, ey = ty + Math.sin(a) * len * 0.75 - len * 0.4, mx = tx + dx * len * 0.55, my = ty + Math.sin(a) * len * 0.75 + len * 0.16;
    for (let q = 0; q < 14; q++) { const t = q / 14 + 0.06, u = 1 - t, px = u * u * tx + 2 * u * t * mx + t * t * ex, py = u * u * ty + 2 * u * t * my + t * t * ey, fl = len * 0.24 * Math.sin(Math.PI * (0.15 + t * 0.85)); for (const s of [-1, 1]) poly(g, [[px, py], [px + dx * fl * 0.55 + s * fl * 0.22, py - fl * 0.78], [px + dx * len * 0.09, py - len * 0.01]], l.of(l.snow && q > 5 ? "#f4f9ff" : ["#2f7258", "#4f9a56", "#93c65c"][k > 0.62 ? 2 : k > 0.34 ? 1 : 0], 0.15 + k + (s === l.from ? 0.14 : 0), far)); }
  }
  dot(g, tx, ty - r * 0.05, r * 0.1, l.of("#8f6448", 0.4, far));
}
export function observatory(g: G, l: Light, x: number, y: number, s: number, far: number) {
  const wall = "#fff1dc", cap = "#8fb0a4"; box(g, x - 2.5 * s, y, 5 * s, 0.75 * s, fade(g, y + 0.75 * s, y, l.of(wall, 0.95, far), l.of(wall, 0.6, far))); box(g, x - 2.6 * s, y + 0.72 * s, 5.2 * s, 0.09 * s, l.of("#ffffff", 1, far));
  windows(g, l, x, y + 0.15 * s, 4.4 * s, 0.45 * s, 13, 1, far, 3);
  for (const [dx, r, b] of [[-2.1, 0.5, 0.8], [2.1, 0.5, 0.8], [0, 0.92, 1.15]]) { turned(g, l, x + dx * s, y, s, [[r, 0], [r, b], [r * 1.06, b + 0.05]], wall, far); turned(g, l, x + dx * s, y, s, dome(r * 0.95, b + 0.05, r * 0.85), cap, far); if (lit(l)) glow(g, x + dx * s, y + 0.4 * s, r * 3 * s, WARM, 0.45 * l.mix.lamp); }
}

/* ------------------------------------------------------------------ Paris */
export function ironTower(g: G, l: Light, x: number, y: number, h: number, far: number) {
  const iron = "#b08a72", half = (t: number) => h * (0.2 * Math.exp(-t * 3.3) + 0.0085 * (1 - t) + 0.004), inner = (t: number) => (t < 0.36 ? h * (0.108 - t * 0.29) : 0);
  for (const s of [-1, 1]) {
    const out: Pt[] = [], inn: Pt[] = []; for (let i = 0; i <= 40; i++) { const t = (i / 40) * 0.92; out.push([x + s * half(t), y + t * h]); inn.push([x + s * Math.min(inner(t), half(t) * 0.8), y + t * h]); }
    poly(g, [...out, ...inn.reverse()], l.of(iron, s === l.from ? 0.92 : 0.42, far));
    for (let i = 0; i < 26; i++) { const t = i / 28, u = (i + 1) / 28, a = half(t), b = Math.min(inner(t), a * 0.8), c = half(u), d = Math.min(inner(u), c * 0.8); for (const [p, q] of [[a, d], [b, c]]) line(g, [[x + s * p, y + t * h], [x + s * q, y + u * h]], h * 0.0028, l.of(s === l.from ? "#7f5f5c" : "#d9b394", 0.7, far, 0.75)); }
  }
  g.strokeStyle = l.of(iron, 0.7, far); g.lineWidth = h * 0.012; g.beginPath(); g.arc(x, y + h * 0.035, h * 0.098, 0.1, 3.04); g.stroke();
  for (const [t, k] of [[0.2, 1.14], [0.37, 1.18], [0.86, 2.4]]) { box(g, x - half(t) * k, y + t * h, half(t) * k * 2, h * 0.017, l.of("#c9a184", 0.85, far)); box(g, x - half(t) * k, y + t * h, half(t) * k * 2, h * 0.005, l.of("#6f5054", 0.3, far)); }
  box(g, x - h * 0.003, y + h * 0.9, h * 0.006, h * 0.1, l.of(iron, 0.7, far));
  if (lit(l)) for (const t of [0.03, 0.12, 0.2, 0.29, 0.37, 0.5, 0.64, 0.8, 0.9]) glow(g, x, y + t * h, h * (0.2 - t * 0.13), "#ffb95c", 0.34 * l.mix.lamp);
}
export function whiteDomes(g: G, l: Light, x: number, y: number, s: number, far: number) {
  const c = "#fff6ea"; turned(g, l, x, y, s, [[1.25, 0], [1.25, 0.8], [1.3, 0.85]], c, far); windows(g, l, x, y + 0.1 * s, 2 * s, 0.6 * s, 7, 1, far, 2);
  const egg = (dx: number, b: number, r: number, h: number) => { turned(g, l, x + dx * s, y, s, [[r, 0.7], [r, b], [r * 1.05, b + 0.03]], c, far); turned(g, l, x + dx * s, y, s, [[r * 0.98, b], [r * 1.0, b + h * 0.25], [r * 0.82, b + h * 0.55], [r * 0.46, b + h * 0.82], [r * 0.14, b + h * 0.96], [r * 0.13, b + h * 1.12], [0, b + h * 1.3]], c, far, 1, 0.45); };
  egg(-0.86, 1.05, 0.26, 0.6); egg(0.86, 1.05, 0.26, 0.6); egg(0, 1.35, 0.52, 1.15);
}

/* ------------------------------------------------------------------ streets */
export type Front = { ivy?: -1 | 1; climber?: "rose" | "wisteria";
  x: number; y: number; w: number; floors: number; storey: number; bays: number; wall: string; trim: string; seed: number; far?: number;
  roof: "mansard" | "cornice" | "tile"; cap: string; brick?: boolean; balconies?: boolean; shutters?: string; stoop?: boolean; door?: string; shop?: string; boxes?: string[]; arch?: boolean; escape?: boolean;
};
/** The front of a tall town house. Paris, Berlin, New York and Shanghai all start here and dress it differently. */
export function front(g: G, l: Light, o: Front) {
  if (!seen(g, o.x - o.w * 0.4, o.x + o.w * 1.4)) return;
  const rng = createRng(o.seed), far = o.far ?? 0, { x, y, w, storey: st, bays } = o, h = o.floors * st, up = (c: string, k: number, a = 1) => l.of(c, k, far, a), k = 0.8 + rng.range(-0.06, 0.06), bw = w / bays;
  box(g, x, y, w, h, fade(g, y + h, y, up(o.wall, k + 0.12), up(o.wall, k), up(o.wall, k - 0.22)));
  if (o.brick) for (let i = 0; i < w * h * 26; i++) box(g, x + rng.next() * (w - 0.16), y + rng.next() * h, 0.15, 0.05, up(o.wall, k + rng.range(-0.3, 0.25), 0.55));
  else for (let i = 0; i < 50; i++) dot(g, x + w * (0.1 + rng.next() * 0.8), y + rng.next() * h, w * rng.range(0.03, 0.1), up(o.wall, k + rng.range(-0.14, 0.18), 0.22), w * 0.02, rng.range(-0.2, 0.2));
  box(g, l.from > 0 ? x : x + w * 0.9, y, w * 0.1, h, up(o.wall, 0.1, 0.3));
  for (let f = 1; f < o.floors; f++) box(g, x, y + f * st - 0.03, w, 0.07, up(o.trim, 0.9));
  const ground = !!o.shop;
  for (let f = 0; f < o.floors; f++) for (let b = 0; b < bays; b++) {
    if (f === 0 && (ground || (o.door && b === bays - 1))) continue;
    const ww = bw * 0.44, wh = st * (f === o.floors - 1 ? 0.52 : 0.62), wx = x + bw * (b + 0.5) - ww / 2, wy = y + f * st + st * 0.18;
    if (o.shutters) for (const s of [-1, 1]) { const sx = wx + ww / 2 + s * ww * 0.8 - ww * 0.2; box(g, sx, wy, ww * 0.4, wh, up(o.shutters, 0.6 + s * l.from * 0.16)); for (let q = 1; q < 7; q++) box(g, sx + ww * 0.05, wy + (wh * q) / 7, ww * 0.3, wh * 0.018, up(o.shutters, 0.12)); }
    pane(g, l, rng, wx, wy, ww, wh, { far, frame: o.trim, arch: o.arch });
    if (!o.arch) { box(g, wx - ww * 0.2, wy + wh + ww * 0.1, ww * 1.4, ww * 0.2, up(o.trim, 1)); box(g, wx - ww * 0.2, wy + wh + ww * 0.07, ww * 1.4, ww * 0.06, up(o.wall, 0.1, 0.6)); }
    box(g, wx - ww * 0.18, wy - ww * 0.2, ww * 1.36, ww * 0.12, up(o.trim, 0.95));
    if (o.balconies && f > 0) { const by = wy - ww * 0.12, bh = ww * 0.62; for (let q = 0; q <= 8; q++) box(g, wx - ww * 0.24 + (ww * 1.48 * q) / 8 - 0.012, by, 0.024, bh, up("#4a4658", 0.4)); for (const q of [0, bh * 0.5, bh]) box(g, wx - ww * 0.26, by + q, ww * 1.52, 0.03, up("#4a4658", 0.5)); }
    if (o.boxes && rng.chance(0.6)) for (let q = 0; q < 24; q++) dot(g, wx + ww * rng.range(-0.2, 1.2), wy - ww * rng.range(-0.2, 0.12), ww * rng.range(0.06, 0.13), q < 12 ? up(rng.pick(["#4f9150", "#7db956"]), rng.range(0.5, 1)) : up(l.snow ? "#f4f8ff" : rng.pick(o.boxes), rng.range(0.6, 1)));
  }
  if (o.escape) for (let f = 1; f < o.floors; f++) { const ex = x + w * 0.08, ew = w * 0.5, ey = y + f * st, c = up("#4a4658", 0.45); box(g, ex, ey, ew, 0.05, c); box(g, ex, ey + st * 0.3, ew, 0.03, c); for (let q = 0; q <= 9; q++) box(g, ex + (ew * q) / 9, ey, 0.018, st * 0.3, c); if (f < o.floors - 1) for (const q of [0, 0.09]) line(g, [[ex + ew * (f % 2 ? 0.1 : 0.8) + q, ey], [ex + ew * (f % 2 ? 0.8 : 0.1) + q, ey + st]], 0.03, c); }
  if (o.shop) {
    box(g, x, y, w, st * 0.94, up(o.shop, 0.5)); box(g, x, y + st * 0.76, w, st * 0.18, up(o.shop, 0.85));
    for (const [a, b] of [[0.06, 0.4], [0.45, 0.58], [0.63, 0.94]]) { box(g, x + w * a, y + st * (b - a < 0.2 ? 0 : 0.14), w * (b - a), st * (b - a < 0.2 ? 0.68 : 0.54), lit(l) ? fade(g, y + st * 0.7, y, "#ffe6a8", "#ffb660") : fade(g, y + st * 0.68, y, up("#4f5f84", 0.45), up("#e0a878", 0.72))); }
    for (const [a, b] of [[0.08, 0.38], [0.65, 0.92]]) { // two shelves of whatever they sell, and the light sliding down the glass
      for (const row of [0.15, 0.37]) { box(g, x + w * a, y + st * row, w * (b - a), st * 0.02, up("#a9704c", 0.6)); for (let q = 0; q < 8; q++) { const gx = x + w * (a + ((b - a) * (q + 0.5)) / 8), gh = st * rng.range(0.05, 0.13), c = up(rng.pick(["#ffcf6b", "#f08a6c", "#fff0d8", "#8fc4a0", "#e8a0b4", "#d99a5c"]), rng.range(0.75, 1)); if (rng.chance(0.5)) dot(g, gx, y + st * (row + 0.02) + gh * 0.5, w * 0.014, c, gh * 0.5); else box(g, gx - w * 0.012, y + st * (row + 0.02), w * 0.024, gh, c); } }
      poly(g, [[x + w * a, y + st * 0.3], [x + w * (a + 0.13), y + st * 0.66], [x + w * (a + 0.19), y + st * 0.66], [x + w * a, y + st * 0.14]], up("#f4fbff", 1, 0.26));
    }
    if (lit(l)) glow(g, x + w / 2, y + st * 0.35, w * 0.8, WARM, 0.5 * l.mix.lamp);
    const n = 9, ay = y + st * 0.76; for (let q = 0; q < n; q++) { const a = x + w * (0.03 + (0.94 * q) / n), c = w * 0.94 / n, d = (q - n / 2) * w * 0.006; poly(g, [[a, ay], [a + c, ay], [a + c + d + w * 0.006, ay - st * 0.2], [a + d, ay - st * 0.2]], up(l.snow ? "#f4f8ff" : q % 2 ? "#fff6e6" : o.shop, 0.95)); }
  }
  if (o.door) {
    const rise = o.stoop ? st * 0.26 : 0, dw = bw * 0.44, dx = x + bw * (bays - 0.5) - dw / 2, dh = st * (o.stoop ? 0.62 : 0.7);
    box(g, dx - dw * 0.2, y + rise, dw * 1.4, dh + dw * 0.2, up(o.trim, 0.95)); box(g, dx, y + rise, dw, dh, up(o.door, 0.65)); box(g, dx + dw * 0.14, y + rise + dh * 0.72, dw * 0.72, dh * 0.2, lit(l) ? "#ffe2a0" : up("#5d7fa0", 0.6)); dot(g, dx + dw * 0.84, y + rise + dh * 0.42, dw * 0.05, up("#ffd97a", 1));
    if (lit(l)) glow(g, dx + dw / 2, y + rise + dh, st * 0.8, WARM, 0.5 * l.mix.lamp);
    if (o.stoop) for (let q = 0; q < 5; q++) { const s = 1 + (5 - q) * 0.12; box(g, dx + dw / 2 - dw * 0.62 * s, y - 0.05 + (rise * q) / 5, dw * 1.24 * s, rise / 5 + 0.05, up(o.trim, 0.98 - q * 0.02)); box(g, dx + dw / 2 - dw * 0.62 * s, y - 0.05 + (rise * q) / 5, dw * 1.24 * s, rise * 0.07, up(o.wall, 0.2, 0.8)); }
  }
  // The roof's shadow lies along the top of the wall, and something green has been climbing up from the pavement for years.
  box(g, x, y + h - st * 0.3, w, st * 0.3, fade(g, y + h, y + h - st * 0.3, up(o.wall, 0.08, 0.5), up(o.wall, 0.08, 0)));
  if (o.ivy) { const s = o.ivy; for (let q = 0; q < 46; q++) { const t = rng.next() ** 1.5, hang = (1 - t) ** 0.8, cx = (s < 0 ? x : x + w) - s * w * (0.03 + 0.5 * hang * rng.next() ** 1.7); leaves(g, l, cx, y + h * t * 0.86, st * rng.range(0.1, 0.13 + hang * 0.12), { colours: o.climber === "rose" ? ["#3f7d4e", "#5f9f4f", "#93c456", "#e3f08f"] : o.climber === "wisteria" ? ["#6f5fae", "#9f8fdc", "#c8b8f4", "#eee3ff"] : ["#3f7d4e", "#5f9f4f", "#93c456", "#d6ea80"], seed: o.seed * 40 + q, far, many: 0.2, leaf: 0.24, blooms: o.climber === "rose" ? ["#ff8fa6", "#ffd0da"] : undefined }); } }
  const top = y + h, over = w * 0.025, white = l.snow ? "#f4f8ff" : null;
  if (o.roof === "mansard") {
    const r = st * 0.92, inn = w * 0.05; poly(g, [[x - over, top], [x + w + over, top], [x + w - inn, top + r], [x + inn, top + r]], fade(g, top + r, top, up(white ?? o.cap, 0.98), up(o.cap, 0.55)));
    for (let q = 0; q < 26; q++) { const a = rng.next(); line(g, [[x + w * a, top], [x + inn + (w - inn * 2) * a, top + r]], 0.015, up(o.cap, 0.2, 0.4)); }
    for (let b = 0; b < bays; b++) { const cx = x + bw * (b + 0.5), dw = bw * 0.36; box(g, cx - dw * 0.68, top + r * 0.1, dw * 1.36, r * 0.62, up(o.trim, 0.92)); pane(g, l, rng, cx - dw / 2, top + r * 0.16, dw, r * 0.5, { far, frame: o.trim }); poly(g, [[cx - dw * 0.85, top + r * 0.7], [cx + dw * 0.85, top + r * 0.7], [cx, top + r * 0.95]], up(white ?? o.cap, 1)); }
    box(g, x + inn, top + r, w - inn * 2, 0.07, up(white ?? o.trim, 0.9));
    for (const a of [0.14, 0.82]) { box(g, x + w * a, top + r, w * 0.11, st * 0.42, up("#d9a184", 0.7)); for (let q = 0; q < 3; q++) box(g, x + w * (a + 0.012 + q * 0.034), top + r + st * 0.42, w * 0.022, st * 0.13, up("#c9765a", 0.85)); }
  } else if (o.roof === "cornice") {
    for (let q = 0; q < 16; q++) box(g, x + (w * (q + 0.25)) / 16, top - st * 0.13, (w / 16) * 0.5, st * 0.13, up(o.cap, 0.6)); box(g, x - over * 2, top, w + over * 4, st * 0.13, up(o.cap, 0.95)); box(g, x - over * 2, top - 0.02, w + over * 4, 0.05, up(o.cap, 0.2)); box(g, x - over * 2.4, top + st * 0.13, w + over * 4.8, st * 0.05, up(white ?? o.cap, 1));
    box(g, x + w * 0.7, top + st * 0.18, w * 0.13, st * 0.4, up("#a9685a", 0.6));
  } else {
    const r = st * 0.66; poly(g, [[x - over * 4, top - 0.06], [x + w + over * 4, top - 0.06], [x + w - w * 0.05, top + r], [x + w * 0.05, top + r]], fade(g, top + r, top, up(white ?? o.cap, 0.95), up(o.cap, 0.6)));
    for (let q = 0; q <= 34; q++) { const a = q / 34; line(g, [[x - over * 4 + (w + over * 8) * a, top - 0.04], [x + w * 0.05 + w * 0.9 * a, top + r]], 0.025, up(o.cap, 0.22, 0.6)); } box(g, x + w * 0.04, top + r - 0.03, w * 0.92, 0.1, up(white ?? o.cap, 1));
  }
}

export function lampPost(g: G, l: Light, x: number, y: number, h: number, metal = "#4a4a62", globe = false) {
  box(g, x - 0.035, y, 0.07, h, l.of(metal, 0.45)); box(g, x - 0.07, y, 0.14, h * 0.14, l.of(metal, 0.5));
  if (globe) for (const d of [-0.24, 0, 0.24]) { const gy = y + h + (d ? 0.02 : 0.24); if (d) line(g, [[x, y + h - 0.16], [x + d, y + h - 0.1]], 0.035, l.of(metal, 0.5)); dot(g, x + d, gy, 0.115, lit(l) ? "#ffedbd" : l.of("#fff8ea", 0.95)); if (lit(l)) glow(g, x + d, gy, 1.2, WARM, 0.5 * l.mix.lamp); }
  else { poly(g, [[x - 0.12, y + h], [x + 0.12, y + h], [x + 0.17, y + h + 0.35], [x - 0.17, y + h + 0.35]], lit(l) ? "#ffe9ae" : l.of("#eef2ea", 0.9)); poly(g, [[x - 0.22, y + h + 0.35], [x + 0.22, y + h + 0.35], [x, y + h + 0.6]], l.of(metal, 0.5)); if (lit(l)) glow(g, x, y + h + 0.18, 2.1, WARM, 0.75 * l.mix.lamp); }
}
export function phoneBox(g: G, l: Light, x: number, y: number, h: number) {
  const w = h * 0.38, red = "#e2483f"; box(g, x - w / 2, y, w, h * 0.9, l.of(red, 0.85)); box(g, l.from > 0 ? x - w / 2 : x + w * 0.36, y, w * 0.14, h * 0.9, l.of(red, 0.3));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) box(g, x - w * 0.33 + i * w * 0.23, y + h * (0.11 + j * 0.107), w * 0.19, h * 0.088, lit(l) ? "#fff0c0" : l.of("#a9cfe0", 0.85));
  box(g, x - w * 0.42, y + h * 0.78, w * 0.84, h * 0.075, lit(l) ? "#fff6dc" : l.of("#fffaf0", 1)); g.fillStyle = l.of(l.snow ? "#f4f8ff" : red, 0.98); g.beginPath(); g.moveTo(x - w * 0.54, y + h * 0.9); g.quadraticCurveTo(x, y + h * 1.06, x + w * 0.54, y + h * 0.9); g.fill();
  if (lit(l)) glow(g, x, y + h * 0.5, h * 0.9, WARM, 0.45 * l.mix.lamp);
}
/** Something on wheels, seen from the side: a red bus or a yellow cab. */
export function wheels(g: G, l: Light, x: number, y: number, s: number, kind: "bus" | "cab") {
  const bus = kind === "bus", w = s * (bus ? 2.5 : 2.1), h = s * (bus ? 1.45 : 0.5), c = bus ? "#e2483f" : "#ffc93c", glass = lit(l) ? "#fff0c0" : l.of("#7fa5c4", 0.75);
  g.fillStyle = fade(g, y + h, y, l.of(c, 1), l.of(c, 0.6)); g.beginPath(); g.roundRect(x, y + s * 0.14, w, h, s * 0.13); g.fill();
  if (bus) { for (const r of [0.36, 0.98]) for (let i = 0; i < 6; i++) box(g, x + w * (0.05 + i * 0.155), y + s * r, w * 0.125, s * 0.34, glass); box(g, x, y + s * 0.8, w, s * 0.07, l.of("#fff4e0", 0.95)); if (l.snow) box(g, x + s * 0.08, y + s * 1.55, w - s * 0.16, s * 0.09, l.of("#f4f8ff", 1)); }
  else { poly(g, [[x + w * 0.2, y + s * 0.6], [x + w * 0.32, y + s * 1.02], [x + w * 0.7, y + s * 1.02], [x + w * 0.84, y + s * 0.6]], l.of(l.snow ? "#f4f8ff" : c, 0.95)); poly(g, [[x + w * 0.26, y + s * 0.62], [x + w * 0.345, y + s * 0.94], [x + w * 0.5, y + s * 0.94], [x + w * 0.5, y + s * 0.62]], glass); poly(g, [[x + w * 0.53, y + s * 0.62], [x + w * 0.53, y + s * 0.94], [x + w * 0.68, y + s * 0.94], [x + w * 0.77, y + s * 0.62]], glass); for (let i = 0; i < 16; i++) box(g, x + w * (0.1 + i * 0.05), y + s * (0.36 + (i % 2) * 0.05), w * 0.05, s * 0.05, l.of("#3a3448", 0.5)); box(g, x + w * 0.45, y + s * 1.02, w * 0.12, s * 0.1, lit(l) ? "#fff0b8" : l.of("#fff4e0", 0.95)); }
  for (const q of [0.2, 0.8]) { dot(g, x + w * q, y + s * 0.15, s * 0.19, l.of("#3a3448", 0.35)); dot(g, x + w * q, y + s * 0.15, s * 0.085, l.of("#d9d4d8", 0.85)); }
}
/** A round table under a parasol, set for two. */
export function cafe(g: G, l: Light, x: number, y: number, s: number, colour: string, shade = true) {
  const c = (k: number) => l.of("#5a4a58", k);
  for (const d of [-0.62, 0.62]) { box(g, x + d * s - 0.17 * s, y + 0.42 * s, 0.34 * s, 0.05 * s, l.of("#e8b87c", 0.9)); line(g, [[x + d * s - 0.14 * s, y], [x + d * s - 0.14 * s, y + 0.42 * s]], 0.03 * s, c(0.5)); line(g, [[x + d * s + 0.14 * s, y], [x + d * s + 0.14 * s, y + 0.42 * s]], 0.03 * s, c(0.5)); g.strokeStyle = l.of("#d99f66", 0.8); g.lineWidth = 0.05 * s; g.beginPath(); g.arc(x + d * 1.24 * s, y + 0.68 * s, 0.17 * s, 0, 7); g.stroke(); }
  box(g, x - 0.025 * s, y, 0.05 * s, (shade ? 1.9 : 0.66) * s, c(0.55)); dot(g, x, y + 0.68 * s, 0.4 * s, l.of("#fff6e6", 0.98), 0.065 * s); box(g, x - 0.18 * s, y + 0.72 * s, 0.1 * s, 0.09 * s, l.of("#ffffff", 1)); box(g, x + 0.12 * s, y + 0.72 * s, 0.07 * s, 0.17 * s, l.of("#8fc4b0", 0.9));
  if (shade) for (let i = 0; i < 6; i++) { const a = -1 + i / 3, b = a + 1 / 3; poly(g, [[x + a * 0.98 * s, y + 1.52 * s], [x + b * 0.98 * s, y + 1.52 * s], [x, y + 2.02 * s]], l.of(l.snow ? "#f4f8ff" : i % 2 ? "#fff6e6" : colour, 0.72 + (i / 5 - 0.5) * 0.4 * l.from)); }
}
export function bicycle(g: G, l: Light, x: number, y: number, s: number, colour: string) {
  const dark = l.of("#3f3a4c", 0.5), c = l.of(colour, 0.85); g.strokeStyle = dark; g.lineWidth = 0.035 * s; for (const d of [-0.42, 0.42]) { g.beginPath(); g.arc(x + d * s, y + 0.29 * s, 0.28 * s, 0, 7); g.stroke(); }
  line(g, [[x - 0.42 * s, y + 0.29 * s], [x - 0.16 * s, y + 0.66 * s], [x + 0.3 * s, y + 0.68 * s], [x - 0.02 * s, y + 0.29 * s], [x - 0.42 * s, y + 0.29 * s]], 0.045 * s, c); line(g, [[x - 0.02 * s, y + 0.29 * s], [x - 0.19 * s, y + 0.76 * s]], 0.045 * s, c); line(g, [[x + 0.42 * s, y + 0.29 * s], [x + 0.27 * s, y + 0.86 * s], [x + 0.16 * s, y + 0.88 * s]], 0.045 * s, c); box(g, x - 0.29 * s, y + 0.76 * s, 0.2 * s, 0.05 * s, dark); box(g, x + 0.34 * s, y + 0.62 * s, 0.26 * s, 0.17 * s, l.of("#d9a872", 0.85));
}
/** A street tree in its square of earth. */
export function tree(g: G, l: Light, x: number, y: number, s: number, seed: number, colours: [string, string, string, string], far = 0, blooms?: string[]) {
  for (const [w, k, off] of [[0.22, 0.25, 0], [0.11, 0.75, 0.045 * l.from]]) { g.strokeStyle = l.of("#8f6a58", k, far); g.lineWidth = w * s; g.beginPath(); g.moveTo(x + off, y); g.quadraticCurveTo(x + 0.08 * s + off, y + 1.4 * s, x + off, y + 2.8 * s); g.moveTo(x + 0.04 * s + off, y + 1.7 * s); g.lineTo(x + 0.62 * s, y + 2.7 * s); g.moveTo(x + off, y + 1.9 * s); g.lineTo(x - 0.62 * s, y + 2.8 * s); g.stroke(); }
  for (const [dx, dy, r, i] of [[-0.75, 2.85, 0.78, 0], [0.8, 2.8, 0.75, 1], [0, 3.5, 1, 2], [-0.35, 2.5, 0.5, 3], [0.35, 3.1, 0.7, 4]]) leaves(g, l, x + dx * s, y + dy * s, r * s, { colours, seed: seed + i, far, blooms, leaf: 0.09, many: 1.5 });
}
