/** How everyone in the Fight Club picture moves. Everything repeats exactly after LOOP seconds. */
import pieces from "./pieces.json";

export const LOOP = 8;
export const WIDE = 900, TALL = 843;
export type Who = "soldier" | "shark" | "molten" | "lilac" | "meemoo" | "orb" | "mac";
/** A soft spot that sways by itself (an ear, a wing tip): x, y, how wide, sway x, sway y, swings a loop, when. */
type Sway = [number, number, number, number, number, number, number];
type Body = { foot: [number, number]; tilt: number; bob: number; drift?: number; breath: number; beat: number; late: number; sways: Sway[]; blinks: number[] };

export const BODIES: Record<Who, Body> = {
  soldier: { foot: [430, 390], tilt: 0.9, bob: 3, breath: 0.012, beat: 3, late: 0.1, blinks: [1.1, 5.2, 5.45], sways: [[441, 36, 42, 5, 0, 3, 0.2], [384, 145, 18, -2, 1, 4, 0.5], [487, 142, 18, 2, 1, 4, 0.1]] },
  shark: { foot: [330, 510], tilt: 1.5, bob: 4, breath: 0.014, beat: 3, late: 0.45, blinks: [2.6, 6.7], sways: [[285, 222, 48, 6, 0, 3, 0.7], [152, 365, 62, 0, 7, 3, 0.6], [470, 290, 55, 0, -6, 3, 0.75], [335, 432, 24, 2, -3, 4, 0.2]] },
  molten: { foot: [545, 480], tilt: 1.6, bob: 4, breath: 0.016, beat: 4, late: 0.7, blinks: [3.7, 7.3], sways: [[438, 385, 44, -3, 6, 6, 0.1], [615, 440, 44, 3, 6, 6, 0.1], [486, 312, 28, -2, -6, 4, 0.4], [660, 400, 28, 2, 6, 4, 0.5]] },
  lilac: { foot: [560, 760], tilt: 1.3, bob: 3, breath: 0.014, beat: 3, late: 0.3, blinks: [4.6], sways: [[706, 545, 55, 2, 7, 3, 0.1], [574, 598, 14, 3, 0, 5, 0], [626, 705, 16, 2, 3, 4, 0.3], [595, 715, 24, 0, 4, 3, 0.8]] },
  meemoo: { foot: [290, 750], tilt: 1.4, bob: 3, breath: 0.014, beat: 3, late: 0.85, blinks: [], sways: [[125, 600, 62, 0, 5, 3, 0.95], [214, 712, 30, 1, -7, 6, 0.2]] },
  orb: { foot: [572, 513], tilt: 4, bob: 5, drift: 3, breath: 0, beat: 2, late: 0.2, blinks: [], sways: [] },
  mac: { foot: [420, 830], tilt: 0.8, bob: 3, breath: 0.012, beat: 3, late: 0, blinks: [0.5, 3.1, 3.35, 6.2], sways: [[468, 436, 30, 5, 0, 4, 0.2], [540, 478, 34, 3, 3, 4, 0.4], [333, 635, 36, 2, -8, 6, 0.1], [370, 805, 40, 1, -3, 3, 0.5], [438, 822, 20, 3, 0, 4, 0.7]] },
};

const wave = (t: number, times: number, late: number) => Math.sin(Math.PI * 2 * ((t / LOOP) * times + late));

/** Where a point of the picture is at `t` seconds. */
export function moved(who: Who, x: number, y: number, t: number): [number, number] {
  const b = BODIES[who];
  let X = x, Y = y;
  for (const [cx, cy, r, dx, dy, times, late] of b.sways) {
    const near = Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (r * r)) * wave(t, times, late);
    X += dx * near; Y += dy * near;
  }
  const [fx, fy] = b.foot, breath = wave(t, b.beat, b.late) * b.breath;
  X = fx + (X - fx) * (1 - breath * 0.6); Y = fy + (Y - fy) * (1 + breath);
  const a = (wave(t, 1, b.late) * b.tilt * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [
    fx + (X - fx) * c - (Y - fy) * s + (b.drift ?? 0) * wave(t, 1, b.late + 0.25),
    fy + (X - fx) * s + (Y - fy) * c + b.bob * wave(t, 2, b.late + 0.3),
  ];
}

export const blinking = (who: Who, t: number) => BODIES[who].blinks.some((at) => t % LOOP >= at && t % LOOP < at + 0.14);
/** The heat in Molten's cracks, 0 to 1. */
export const heat = (t: number) => 0.45 + 0.4 * wave(t, 4, 0) + 0.15 * wave(t, 11, 0.3);

const rand = (n: number) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

/** Where the three sparklers burn. */
export const FIRES: [number, number][] = [[350, 200], [432, 425], [640, 520]];
/** How brightly each one burns. It gutters, as a real one does. */
export const burning = (i: number, t: number) => 0.84 + 0.1 * wave(t, 13 + i * 4, i * 0.3) + 0.06 * wave(t, 37 + i * 5, i * 0.7);

export type Spark = { x: number; y: number; fromX: number; fromY: number; bright: number; size: number; /** How far into its last crackle. */ crackle: number };
const SPARKS = Array.from({ length: 640 }, (_, i) => {
  const fire = i % 3, a = rand(i) * Math.PI * 2, life = 0.45 + rand(i + 900) * 0.65;
  return { fire, born: rand(i + 300) * LOOP, life, vx: Math.cos(a), vy: Math.sin(a), far: (fire === 1 ? 220 : 90) + rand(i + 600) * (fire === 1 ? 200 : 170), size: 1.5 + rand(i + 1200) * 1.6, crackles: rand(i + 1500) > 0.6 };
});
export function sparksAt(t: number): Spark[] {
  const out: Spark[] = [];
  for (const s of SPARKS) {
    const age = ((((t - s.born) % LOOP) + LOOP) % LOOP) / s.life;
    if (age >= 1) continue;
    const at = (k: number): [number, number] => { const q = 1 - (1 - Math.max(0, k)) ** 2.2; return [FIRES[s.fire][0] + s.vx * s.far * q, FIRES[s.fire][1] + s.vy * s.far * q + 34 * k * k]; };
    const [x, y] = at(age), [fromX, fromY] = at(age - 0.16);
    out.push({ x, y, fromX, fromY, size: s.size, bright: Math.min(1, age * 8) * (1 - age) ** 0.7, crackle: s.crackles && age > 0.72 ? (age - 0.72) / 0.28 : 0 });
  }
  return out;
}

/** Little stars of light on shiny things: who wears it, where, when, how big. */
const GLINTS: [Who, number, number, number, number][] = [["soldier", 438, 98, 1.7, 26], ["shark", 284, 213, 2.9, 18], ["mac", 387, 508, 4.3, 24], ["shark", 149, 365, 5.4, 18], ["mac", 486, 514, 4.55, 18], ["shark", 484, 283, 6.9, 18]];
export const glintsAt = (t: number) => GLINTS.flatMap(([who, x, y, at, size]) => {
  const k = ((((t - at) % LOOP) + LOOP) % LOOP) / 0.6;
  if (k >= 1) return [];
  const [X, Y] = moved(who, x, y, t);
  return [{ x: X, y: Y, size: size * Math.sin(Math.PI * k), turn: k * 0.8 }];
});

export type Piece = keyof typeof pieces.pieces;
export const PIECES = pieces.pieces as Record<Piece, number[]>;
export const SHEET = pieces.size;
