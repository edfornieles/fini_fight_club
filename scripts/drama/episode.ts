/** CRUMBS, episode 1: who is in it, what they say, and what each shot looks like. Times are seconds within the shot.
 *  film.tsx draws it, sound.ts makes the sound, cut.py puts the words on. */
import { face } from "../../src/lib/sulks";
import type { FaceExpression } from "../../src/lib/finiFaceMood";

export type V3 = [number, number, number];
export const CAST = {
  toast: { id: 1029, name: "TOAST", colour: "#ffe2b8" },
  regal: { id: 4432, name: "REGAL", colour: "#7fb0ff" },
  floss: { id: 1207, name: "FLOSS", colour: "#ff9fe0" },
  twiggy: { id: 1, name: "TWIGGY", colour: "#ffa552" },
  marxboo: { id: 11818, name: "MARXBOO", colour: "#ff6b5e" },
  minty: { id: 1052, name: "MINTY", colour: "#9ff0d0" },
} as const;
export type Who = keyof typeof CAST;

const F = {
  calm: face("own", "flat", "none"), cross: face("own", "flat", "angry"), rage: face("wide", "frown", "angry"), hurt: face("sad", "wavy", "worried"), shock: face("wide", "o", "raised"),
  smug: face("sleepy", "own", "raised"), narrow: face("sleepy", "flat", "angry"), guilty: face("dots", "wavy", "worried"), wide: face("wide", "flat", "worried"), proud: face("closed", "own", "raised"), sly: face("own", "own", "raised"), stare: face("own", "flat", "raised"), munch: face("sleepy", "munch", "none"), dizzy: face("dizzy", "wavy", "raised"),
};
/** `clip` plays from `from` at `speed`. `turn`: which way they face. `lookTo`: the head turns from, to, between these two moments. `tilt`: the head tips forward.
 *  `swing` and `hit`: when the slap starts and lands. `stuck`: the slice of toast is on Regal's cheek. `taste`: a paw goes to the mouth and back. */
export type Part = { at: V3; to?: V3; turn?: number; clip: string; from?: number; speed?: number; face: FaceExpression; then?: [number, FaceExpression][]; lookTo?: [number, number, number, number]; tilt?: number; swing?: [number, number]; hit?: number; stuck?: boolean; taste?: [number, number] };
export type Line = { who: Who; at: number; text: string; long: number; mood?: "happy" | "calm" | "sad" };
/** `punch`: the picture jumps closer at this moment. `rate`: below 1 is slow motion. `crumbs`: on Regal's front. */
export type Shot = { name: string; long: number; from: V3; to?: V3; look: V3; lookTo?: V3; fov: number; parts: Partial<Record<Who, Part>>; lines: Line[]; flash?: number[]; crumbs?: boolean; punch?: [number, number]; rate?: number; tint?: string };

const TWIG: Part = { at: [1.62, 0, -1.8], turn: -0.3, clip: "fin_neutral_idle", speed: 0.25, face: F.calm };
/** Where everyone stands at the banquet. Twiggy is there from the first wide shot, in the corner. */
const ROUND = {
  toast: { at: [-0.48, 0, 1.15], turn: 0.5, clip: "fin_neutral_idle", face: F.rage },
  regal: { at: [0.48, 0, 1.15], turn: -0.45, clip: "fin_neutral_idle", from: 3, face: F.shock },
  marxboo: { at: [-1.0, 0, -0.5], turn: 0.45, clip: "fin_neutral_idle", from: 1, face: F.shock },
  minty: { at: [0.02, 0.32, -1.0], turn: 0, clip: "fin_neutral_idle2", face: F.shock },
  floss: { at: [0.84, 0, -0.45], turn: -0.4, clip: "fin_neutral_idle", from: 5, face: F.guilty },
  twiggy: TWIG,
} satisfies Partial<Record<Who, Part>>;
const SLAP: Pick<Shot, "parts"> = { parts: {
  toast: { at: [-0.42, 0, 1.15], turn: 1.25, clip: "fin_neutral_idle", speed: 0.3, face: F.rage, swing: [0.12, 0.46] },
  regal: { at: [0.42, 0, 1.15], turn: -1.15, clip: "fin_neutral_idle", from: 3, speed: 0.3, face: F.proud, then: [[0.3, F.shock], [0.46, F.dizzy]], hit: 0.46 },
} };

export const SHOTS: Shot[] = [
  { name: "crumbs", long: 2.7, from: [0.4, 0.62, 2.95], to: [0.45, 0.58, 2.45], look: [0.48, 0.5, 1.15], fov: 34, crumbs: true,
    parts: { regal: { at: [0.48, 0, 1.15], turn: 0, clip: "fin_neutral_idle", speed: 0, face: F.wide } },
    lines: [{ who: "toast", at: 0.35, long: 1.9, text: "Whose CRUMBS are these?" }] },
  { name: "years", long: 2.8, from: [-0.2, 1.05, 4.2], to: [-0.34, 1.0, 3.8], look: [-0.48, 0.8, 1.15], fov: 36,
    parts: { toast: { at: [-0.48, 0, 1.15], turn: 0.25, clip: "fin_neutral_idle", face: F.hurt, then: [[1.3, F.rage]] } },
    lines: [{ who: "toast", at: 0.25, long: 2.2, mood: "sad", text: "Nine YEARS I've baked for you." }] },
  { name: "yours", long: 2.6, from: [0.25, 1.0, 4.1], look: [0.48, 0.8, 1.15], fov: 36, crumbs: true,
    parts: { regal: { at: [0.48, 0, 1.15], turn: -0.2, clip: "fin_neutral_idle", from: 3, speed: 0.6, face: F.guilty, then: [[1.0, F.sly], [1.9, F.guilty]], lookTo: [0.45, -0.3, 0.55, 0.85] } },
    lines: [{ who: "regal", at: 0.9, long: 0.9, text: "…Yours?" }] },
  { name: "taste", long: 3.0, from: [-0.2, 1.0, 4.0], to: [-0.28, 0.97, 3.6], look: [-0.36, 0.8, 1.15], fov: 34,
    parts: { toast: { at: [-0.48, 0, 1.15], turn: 0.2, clip: "fin_neutral_idle", speed: 0.4, face: F.narrow, then: [[0.95, F.munch], [1.95, F.stare], [2.45, F.shock]], taste: [0.25, 0.95] } }, lines: [] },
  { name: "bought", long: 3.1, from: [-0.44, 0.95, 3.9], to: [-0.46, 0.95, 3.75], look: [-0.48, 0.84, 1.15], fov: 36, flash: [0.12, 1.3], punch: [0.12, 1.25], tint: "red",
    parts: { toast: { at: [-0.48, 0, 1.15], turn: 0.1, clip: "fin_neutral_idle", face: F.rage } },
    lines: [{ who: "toast", at: 0.12, long: 0.9, text: "SHOP." }, { who: "toast", at: 1.3, long: 1.2, text: "BOUGHT." }] },
  { name: "gasp", long: 2.3, from: [0, 3.5, 8.9], to: [0, 3.2, 8.3], look: [0, 0.95, 0], fov: 38, flash: [0.05], parts: ROUND, lines: [] },
  { name: "bake", long: 2.7, from: [0.7, 1.1, 2.6], to: [0.8, 1.05, 2.2], look: [1.02, 0.85, -0.45], fov: 37,
    parts: { floss: { at: [1.02, 0, -0.45], turn: -0.2, clip: "fin_neutral_idle", face: F.guilty, then: [[0.7, F.proud]], lookTo: [0.5, -0.1, 0.4, 0.8] } },
    lines: [{ who: "floss", at: 0.65, long: 1.6, text: "I bake. Constantly." }] },
  { name: "oven", long: 2.8, from: [-0.6, 1.1, 2.7], to: [-0.8, 1.05, 2.1], look: [-1.0, 0.82, -0.5], fov: 37,
    parts: { marxboo: { at: [-1.0, 0, -0.5], turn: 0.25, clip: "fin_neutral_idle", from: 2, speed: 0.5, face: F.narrow } },
    lines: [{ who: "marxboo", at: 0.35, long: 2.0, mood: "calm", text: "You do not own an oven." }] },
  { name: "staff", long: 3.7, from: [0.75, 0.35, 3.9], to: [0.7, 0.35, 3.5], look: [0.48, 0.82, 1.15], fov: 38,
    parts: { regal: { at: [0.48, 0, 1.15], turn: -0.15, clip: "fin_custom_stamp", face: F.rage, then: [[1.7, F.proud]] } },
    lines: [{ who: "regal", at: 0.3, long: 1.0, text: "ENOUGH." }, { who: "regal", at: 1.65, long: 1.6, text: "You're just the STAFF." }] },
  { name: "silence", long: 1.7, from: [-0.29, 0.95, 4.0], to: [-0.33, 0.95, 3.6], look: [-0.36, 0.78, 1.15], fov: 33,
    parts: { toast: { at: [-0.48, 0, 1.15], turn: 0.1, clip: "fin_neutral_idle", speed: 0.15, face: F.calm, then: [[1.1, F.cross]] } }, lines: [] },
  { name: "slap 1", long: 1.0, from: [0, 0.95, 4.6], look: [0, 0.75, 1.15], fov: 38, ...SLAP, lines: [] },
  { name: "slap 2", long: 1.0, from: [-1.75, 1.35, 3.5], look: [0.1, 0.75, 1.15], fov: 38, ...SLAP, lines: [] },
  { name: "slap 3", long: 2.6, from: [0.9, 0.7, 4.0], to: [0.75, 0.75, 3.5], look: [0.15, 0.78, 1.15], fov: 36, rate: 0.36, ...SLAP, lines: [] },
  { name: "stuck", long: 3.6, from: [0.35, 1.0, 4.0], to: [0.4, 1.0, 3.75], look: [0.48, 0.8, 1.15], fov: 36,
    parts: { regal: { at: [0.48, 0, 1.15], turn: -0.1, clip: "fin_neutral_idle", from: 3, speed: 0.4, face: F.dizzy, then: [[0.6, F.shock], [2.4, F.hurt]], stuck: true } },
    lines: [{ who: "regal", at: 0.75, long: 1.4, mood: "calm", text: "You slapped me." }, { who: "regal", at: 2.4, long: 0.9, mood: "sad", text: "With toast." }] },
  { name: "name", long: 2.1, from: [-0.4, 1.0, 3.9], look: [-0.48, 0.78, 1.15], fov: 36, punch: [0.3, 9],
    parts: { toast: { at: [-0.48, 0, 1.15], turn: 0.15, clip: "fin_neutral_idle", face: F.narrow } },
    lines: [{ who: "toast", at: 0.3, long: 1.4, mood: "calm", text: "It's my NAME." }] },
  { name: "cough", long: 2.5, from: [0, 3.2, 8.3], to: [0.35, 2.5, 5.6], look: [0.1, 0.95, 0], lookTo: [1.0, 0.95, -0.9], fov: 38,
    parts: { ...ROUND, regal: { ...ROUND.regal, stuck: true }, twiggy: { ...TWIG, clip: "fin_cough", from: 1.2, speed: 1 } }, lines: [{ who: "twiggy", at: 0.8, long: 0.7, text: "Ahem." }] },
  { name: "stand", long: 2.9, from: [0.7, 1.05, 2.4], look: [0.95, 0.85, -0.45], fov: 37,
    parts: { floss: { at: [0.95, 0, -0.45], turn: 0.1, clip: "fin_neutral_idle", from: 2, face: F.shock, lookTo: [0.5, 0, 0.6, 0.9] } },
    lines: [{ who: "floss", at: 0.35, long: 2.1, text: "I thought that was a COAT STAND." }] },
  { name: "royal", long: 9.0, from: [1.3, 1.05, 1.6], to: [1.5, 1.0, 0.25], look: [1.62, 0.85, -1.8], fov: 37, flash: [5.6, 8.35],
    parts: { twiggy: { at: [1.62, 0, -1.8], turn: -0.1, clip: "fin_neutral_idle", speed: 0.5, face: F.calm, then: [[2.0, F.narrow], [4.6, F.stare], [7.2, F.wide]] } },
    lines: [{ who: "twiggy", at: 0.3, long: 1.7, mood: "calm", text: "I've been here the whole time." }, { who: "twiggy", at: 2.5, long: 2.6, mood: "calm", text: "One of you was swapped at birth." }, { who: "twiggy", at: 7.0, long: 1.0, mood: "calm", text: "It's…" }] },
];
export const FPS = 25;
export const starts = SHOTS.map((_, i) => SHOTS.slice(0, i).reduce((n, s) => n + s.long, 0));
