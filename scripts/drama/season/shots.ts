/** Rough scenes in plain 3D: who stands where, and what the camera does. No words here, only who talks when. Times are seconds within the shot. */
import { face } from "../../../src/lib/sulks";
import type { FaceExpression } from "../../../src/lib/finiFaceMood";

export type V3 = [number, number, number];
export const CAST = { scout: 1024, bongo: 121, wags: 1083, pippa: 3085, chip: 1206, regent: 7739 } as const;
export type Who = keyof typeof CAST;
/** Grown-ups stand taller. */
export const TALL: Partial<Record<Who, number>> = { wags: 1.25, regent: 1.3 };
export type Place = "gates" | "lunch" | "dinner" | "class" | "den";
export type Thing = "bag" | "satchel" | "envelope" | "sandwich" | "half" | "tray" | "medal" | "laptop" | "case";

const F = {
  calm: face("own", "flat", "none"), hope: face("own", "own", "raised"), smile: face("happy", "own", "none"), hurt: face("sad", "wavy", "worried"), sad: face("sad", "flat", "worried"), shock: face("wide", "o", "raised"), horror: face("wide", "wavy", "worried"),
  cold: face("sleepy", "flat", "flat"), sly: face("sleepy", "own", "raised"), stern: face("own", "flat", "angry"), scared: face("wide", "flat", "worried"), guilty: face("dots", "flat", "worried"), proud: face("closed", "own", "raised"), stare: face("own", "flat", "raised"), kind: face("own", "own", "none"),
};
/** `turn` is which way they face (0 is towards +z, 1.57 towards +x). `head`: the head turns by from, to, between two moments. `reach`: a paw goes out (out, up, forwards) between two moments. */
export type Part = { at: V3; to?: V3; go?: [number, number]; turn: number; clip?: string; from?: number; speed?: number; face: FaceExpression; then?: [number, FaceExpression][]; head?: [number, number, number, number]; nod?: number; reach?: { side: "L" | "R"; when: [number, number]; way: V3 } };
export type Prop = { it: Thing; at: V3; to?: V3; go?: [number, number]; turn?: number; spin?: V3; from?: number; until?: number };
export type Shot = { name: string; place: Place; long: number; cam: V3; camTo?: V3; look: V3; lookTo?: V3; fov: number; parts: Partial<Record<Who, Part>>; things?: Prop[]; talk?: [Who, number, number][]; film?: boolean; open?: boolean };

const P = Math.PI, walk = { clip: "fin_custom_walk", speed: 1.4 };
// ---- Lunch: Pippa's table is at 0, the empty one at x = 6.
const PIP: Part = { at: [0.45, 0, -0.75], turn: -0.35, face: F.cold }, CHIP: Part = { at: [1.5, 0, -0.75], turn: -0.3, face: F.calm, from: 2 };
const ASK: Part = { at: [-1.4, 0, -0.6], turn: 1.3, face: F.hope }, ALONE: Part = { at: [6, 0, -0.75], turn: 0, face: F.sad, nod: 0.2 };
const BON: Part = { at: [6.95, 0, -0.75], turn: -0.7, face: F.kind, from: 1 }, NEAR: Part = { at: [5.05, 0, -0.7], turn: 1.05, face: F.kind };
// ---- Dinner: they sit in a row, Regent in the middle.
const D = {
  scout: { at: [-0.95, 0, -0.75], turn: 0.1, face: F.hope } as Part, regent: { at: [0.1, 0, -0.85], turn: 0, face: F.kind, from: 2 } as Part,
  chip: { at: [1.3, 0, -0.75], turn: -0.2, face: F.calm, from: 4 } as Part, pippa: { at: [2.3, 0, -0.75], turn: -0.7, face: F.sly } as Part,
};
// ---- Class: pupils look towards -z, where Regent stands.
const C = {
  regent: { at: [0, 0, -2.3], turn: 0, face: F.stern } as Part, pippa: { at: [-1.25, 0, 0.7], turn: P, face: F.calm } as Part, scout: { at: [0, 0, 0.7], turn: P, face: F.scared, from: 1 } as Part,
  bongo: { at: [1.25, 0, 0.7], turn: P, face: F.kind, from: 3 } as Part, chip: { at: [0.65, 0, 2.3], turn: P, face: F.stare, from: 5 } as Part,
};
const SATCHEL: V3 = [1.85, 0.2, 0.75];

export const SHOTS: Shot[] = [
  // 1
  { name: "1-01", place: "gates", long: 4, cam: [0, 1.3, 7.6], camTo: [0, 1.15, 6.4], look: [0, 1.3, 0], fov: 40, parts: { scout: { at: [-0.55, 0, 3.4], to: [-0.45, 0, 2.2], turn: P, ...walk, face: F.hope }, wags: { at: [0.45, 0, 3.5], to: [0.5, 0, 2.3], turn: P, ...walk, face: F.proud } }, things: [{ it: "case", at: [-1.05, 0.2, 3.4], to: [-0.95, 0.2, 2.2] }] },
  { name: "1-02", place: "gates", long: 5, cam: [-0.3, 1.2, 6.2], camTo: [-0.2, 1.15, 5.8], look: [0, 0.95, 2.2], fov: 36, parts: { scout: { at: [-0.5, 0, 2.2], turn: 0.55, face: F.hope, head: [0, 0.3, 0.3, 0.9] }, wags: { at: [0.5, 0, 2.2], turn: -0.5, face: F.proud } }, talk: [["wags", 0.5, 4.3]] },
  { name: "1-03", place: "gates", long: 3, cam: [0, 1.25, 1.2], camTo: [0, 1.35, 0.4], look: [0, 1.55, -3], fov: 34, parts: { regent: { at: [0, 0.6, -2.9], turn: 0, face: F.stare } } },
  { name: "1-04", place: "gates", long: 3.2, cam: [0.25, 1.2, 4.3], camTo: [0.3, 1.2, 4], look: [0.5, 1.12, 2.2], fov: 33, parts: { wags: { at: [0.5, 0, 2.2], turn: 0.1, face: F.shock, then: [[1.3, F.sad]], head: [0, 0.8, 1.2, 1.8] } } },
  { name: "1-05", place: "lunch", long: 4, cam: [-0.9, 1.6, 4.9], camTo: [-0.6, 1.5, 4.4], look: [-0.8, 0.75, -0.6], lookTo: [-0.45, 0.75, -0.6], fov: 40, parts: { scout: { ...ASK, at: [-2.9, 0, -0.55], to: ASK.at, go: [0, 1.4], ...walk }, pippa: PIP, chip: CHIP }, talk: [["scout", 1.9, 3.3]] },
  { name: "1-06", place: "lunch", long: 2.8, cam: [-0.15, 1.3, 2.7], look: [-0.1, 0.7, -0.7], fov: 38, parts: { pippa: { ...PIP, turn: -0.8, reach: { side: "R", when: [0.3, 1], way: [0.8, -0.1, 0.5] } } }, things: [{ it: "bag", at: [0, 0.72, -0.35], to: [-0.6, 0.62, -0.75], go: [0.4, 1.4] }] },
  { name: "1-07", place: "lunch", long: 2.8, cam: [-0.5, 1.05, 1.5], camTo: [-0.35, 1.02, 1.3], look: [0.42, 0.88, -0.75], fov: 34, parts: { pippa: PIP }, things: [{ it: "bag", at: [-0.6, 0.62, -0.75] }], talk: [["pippa", 0.7, 1.7]] },
  { name: "1-08", place: "lunch", long: 4, cam: [6, 1.7, 4.4], camTo: [6, 1.85, 5.2], look: [6, 0.75, -0.7], fov: 40, parts: { scout: ALONE } },
  { name: "1-09", place: "lunch", long: 5.2, cam: [6.45, 1.25, 3.2], camTo: [6.48, 1.2, 2.9], look: [6.48, 0.75, -0.7], fov: 38, parts: { scout: { ...ALONE, turn: 0.5, then: [[2.6, F.stare]] }, bongo: { ...BON, reach: { side: "R", when: [1.6, 2.4], way: [0.7, 0, 0.7] } } }, things: [{ it: "half", at: [6.8, 0.64, -0.25] }, { it: "half", at: [6.65, 0.64, -0.25], to: [6.2, 0.64, -0.2], go: [1.8, 2.8] }] },
  { name: "1-10", place: "lunch", long: 3.4, cam: [6.1, 1, 1.4], camTo: [6.05, 0.98, 1.2], look: [6, 0.85, -0.75], fov: 34, parts: { scout: { ...ALONE, nod: 0, turn: 0.2, face: F.calm, then: [[1.2, F.smile]] } }, things: [{ it: "half", at: [6.1, 0.64, -0.2] }] },
  { name: "1-11", place: "lunch", long: 5, cam: [6.1, 1.45, 4.4], camTo: [6, 1.4, 4], look: [5.9, 0.9, -0.7], fov: 42, parts: { scout: { ...ALONE, nod: 0, turn: -0.5, face: F.shock }, bongo: { ...BON, face: F.stare }, regent: { ...NEAR, at: [4.4, 0, -0.7], to: [4.85, 0, -0.7], go: [0, 0.7], reach: { side: "L", when: [0.6, 1.3], way: [0.2, 0.2, 1] } } }, things: [{ it: "envelope", at: [5.3, 0.85, -0.45], to: [5.62, 0.72, -0.3], go: [0.9, 1.8] }], talk: [["regent", 1.5, 4]] },
  { name: "1-12", place: "lunch", long: 3, cam: [6.1, 1.1, 0.8], look: [4.85, 1.12, -0.7], fov: 36, parts: { regent: { ...NEAR, at: [4.85, 0, -0.7], face: F.kind } }, talk: [["regent", 0.5, 2.3]] },
  { name: "1-13", place: "lunch", long: 6.4, cam: [5.45, 1.35, 3.5], camTo: [5.45, 1.3, 3.1], look: [5.45, 0.95, -0.7], fov: 40, parts: { scout: { ...ALONE, nod: 0, turn: -0.7, face: F.shock }, regent: { ...NEAR, at: [4.85, 0, -0.7], then: [[1.6, F.sad]], head: [0, -0.7, 1.8, 2.4] } }, things: [{ it: "envelope", at: [6, 0.7, -0.25] }], talk: [["scout", 0.4, 1.4], ["regent", 3.4, 5.4]] },
  { name: "1-14", place: "lunch", long: 4, cam: [0.2, 1.05, 1.6], camTo: [0.3, 1, 0.6], look: [0.45, 0.88, -0.75], fov: 34, parts: { pippa: { ...PIP, turn: 0.35, face: F.stare, then: [[1.1, F.horror]] } } },
  // 2
  { name: "2-01", place: "dinner", long: 4, cam: [0.5, 1.9, 6], camTo: [0.6, 1.7, 5.2], look: [0.65, 0.75, -0.7], fov: 44, parts: { ...D, pippa: { ...D.pippa, face: F.cold } } },
  { name: "2-02", place: "dinner", long: 3, cam: [-0.4, 1.2, 3], camTo: [-0.42, 1.2, 2.7], look: [-0.42, 0.98, -0.8], fov: 38, parts: { scout: { ...D.scout, turn: 0.4, face: F.smile, head: [0, 0.3, 0.4, 1] }, regent: { ...D.regent, turn: -0.4 } } },
  { name: "2-03", place: "dinner", long: 3.4, cam: [1.75, 1.05, 1.2], camTo: [1.85, 1.02, 1], look: [2.3, 0.88, -0.75], fov: 34, parts: { pippa: D.pippa }, talk: [["pippa", 0.6, 2.4]] },
  { name: "2-04", place: "dinner", long: 4.2, cam: [-0.6, 1.02, 1.3], camTo: [-0.65, 1, 1], look: [-0.95, 0.88, -0.75], fov: 34, parts: { scout: { ...D.scout, turn: 0.45, face: F.scared, then: [[2.1, F.hope]] } }, talk: [["scout", 2.2, 3.5]] },
  { name: "2-05", place: "dinner", long: 2.4, cam: [1.75, 1.02, 0.9], look: [2.3, 0.9, -0.75], fov: 32, parts: { pippa: { ...D.pippa, face: F.stare } }, talk: [["pippa", 0.4, 1.4]] },
  { name: "2-06", place: "dinner", long: 3.4, cam: [-0.65, 1, 0.8], camTo: [-0.72, 0.98, 0.55], look: [-0.95, 0.9, -0.75], fov: 32, parts: { scout: { ...D.scout, turn: 0.4, face: F.guilty, then: [[1, F.proud]] } }, talk: [["scout", 1, 2.4]] },
  { name: "2-07", place: "dinner", long: 4, open: true, cam: [-0.7, 1.35, 1.9], look: [-3.4, 0.85, 1], lookTo: [-2.4, 0.85, 1], fov: 40, parts: { bongo: { at: [-4.3, 0, 1], to: [-2.5, 0, 1], turn: 1.45, ...walk, face: F.kind } }, things: [{ it: "tray", at: [-3.85, 0.62, 1.05], to: [-2.05, 0.62, 1.05] }] },
  { name: "2-08", place: "dinner", long: 2.8, cam: [-0.75, 1.02, 0.95], look: [-2.3, 0.85, 1], fov: 35, parts: { bongo: { at: [-2.3, 0, 1], turn: 1.6, face: F.smile } }, things: [{ it: "tray", at: [-1.85, 0.5, 1.02] }], talk: [["bongo", 0.5, 1.7]] },
  { name: "2-09", place: "dinner", long: 4.6, cam: [-0.75, 1.02, 1.2], camTo: [-0.8, 1, 0.8], look: [-0.95, 0.88, -0.75], fov: 34, parts: { scout: { ...D.scout, turn: -0.3, face: F.shock, then: [[1.6, F.guilty], [2.6, F.cold]], head: [0, 0.85, 1.9, 2.8] } } },
  { name: "2-10", place: "dinner", long: 3.8, cam: [-0.95, 1, 0.75], camTo: [-1.05, 1, 0.8], look: [-2.3, 0.85, 1], fov: 34, parts: { bongo: { at: [-2.3, 0, 1], turn: 1.6, face: F.smile, then: [[0.9, F.stare], [1.9, F.hurt]], nod: 0.1 } }, things: [{ it: "tray", at: [-1.85, 0.5, 1.02], to: [-1.85, 0.4, 1.02], go: [1.9, 2.8] }] },
  { name: "2-11", place: "dinner", long: 5.4, cam: [-0.45, 1.15, 2.7], camTo: [-0.46, 1.1, 2.3], look: [-0.46, 0.88, -0.75], fov: 36, parts: { scout: { ...D.scout, turn: 0.1, face: F.guilty }, pippa: { at: [0.55, 0, -0.75], to: [0, 0, -0.72], go: [0, 1], turn: -1, face: F.sly } }, talk: [["pippa", 1.5, 4]] },
  { name: "2-12", place: "dinner", long: 3.4, cam: [-0.85, 0.98, 0.7], camTo: [-0.9, 0.96, 0.25], look: [-0.95, 0.9, -0.75], fov: 32, parts: { scout: { ...D.scout, turn: 0.05, face: F.horror, speed: 0 } } },
  // 3
  { name: "3-01", place: "class", long: 4.4, cam: [-0.45, 1.25, 5], camTo: [-0.45, 1.2, 4.6], look: [-0.5, 0.85, 1.2], fov: 38, parts: { pippa: { at: [-2.2, 0, 1.2], to: [-1, 0, 1.2], go: [0, 1.2], turn: 0.95, ...walk, face: F.sly }, scout: { at: [0.1, 0, 1.2], turn: -0.9, face: F.scared } }, talk: [["pippa", 1.8, 3.4]] },
  { name: "3-02", place: "class", long: 2.4, cam: [-0.55, 1.02, 2.9], look: [0.1, 0.88, 1.2], fov: 35, parts: { scout: { at: [0.1, 0, 1.2], turn: -0.6, face: F.scared, then: [[0.7, F.smile]] } } },
  { name: "3-03", place: "class", long: 4.2, cam: [-0.25, 1.02, 3], camTo: [-0.35, 1, 2.6], look: [-0.95, 0.88, 1.2], fov: 35, parts: { pippa: { at: [-0.95, 0, 1.2], turn: 0.6, face: F.sly, then: [[0.8, F.cold]] } }, talk: [["pippa", 0.8, 3.2]] },
  { name: "3-04", place: "class", long: 5, cam: [-0.5, 2.1, 4.1], camTo: [-0.4, 2, 3.6], look: [0, 0.85, -1.2], fov: 42, parts: { ...C }, things: [{ it: "satchel", at: SATCHEL }], talk: [["regent", 1.1, 4]] },
  { name: "3-05", place: "class", long: 3.4, cam: [-0.62, 1.15, -2.3], camTo: [-0.62, 1.1, -2.1], look: [-0.6, 0.85, 0.7], fov: 46, parts: { pippa: { ...C.pippa, turn: P - 0.1, head: [0, -0.5, 0.6, 1.2], then: [[1.2, F.cold]] }, scout: { ...C.scout, then: [[1.6, F.horror]] } } },
  { name: "3-06", place: "class", long: 5.4, cam: [0.62, 1.2, -2.3], camTo: [0.62, 1.15, -2.1], look: [0.65, 0.8, 0.7], fov: 46, parts: { scout: { ...C.scout, face: F.guilty, head: [0, 0.2, 1, 2], reach: { side: "R", when: [1.6, 3.6], way: [1, 0.15, 0.35] } }, bongo: { ...C.bongo, then: [[3.6, F.stare]], head: [0, 0.45, 3.4, 4] } }, things: [{ it: "satchel", at: SATCHEL }] },
  { name: "3-07", place: "class", long: 4.2, cam: [2, 1.5, -2.3], camTo: [2, 1.4, -2.1], look: [2.02, 0.75, 0.8], fov: 46, parts: { regent: { at: [2.75, 0, 0.85], turn: -1.7, face: F.stern, reach: { side: "R", when: [0.5, 1.4], way: [0.2, 0, 1] } }, bongo: { ...C.bongo, turn: 1.9, face: F.stare, then: [[2.2, F.shock]] } }, things: [{ it: "satchel", at: SATCHEL }, { it: "medal", at: [1.95, 0.35, 0.6], to: [2.05, 0.95, 0.5], go: [1.5, 2.5], from: 1.5 }] },
  { name: "3-08", place: "class", long: 4.6, cam: [0.5, 1, -0.75], camTo: [0.55, 0.98, -0.5], look: [1.25, 0.87, 0.7], fov: 34, parts: { bongo: { ...C.bongo, turn: P + 0.5, face: F.hurt } }, talk: [["bongo", 1.4, 3.1]] },
  { name: "3-09", place: "class", long: 2.8, cam: [0.4, 1, -0.7], camTo: [0.35, 1, -0.5], look: [0, 0.87, 0.7], fov: 34, parts: { scout: { ...C.scout, turn: P - 0.2, face: F.horror, then: [[1.2, F.sad]], nod: 0.15 } } },
  { name: "3-10", place: "den", long: 3.6, cam: [-1.7, 1.55, 1.7], camTo: [-1.45, 1.45, 1.5], look: [0, 0.8, -0.4], fov: 40, parts: { chip: { at: [0, 0, -0.75], turn: 0, face: F.stare } }, things: [{ it: "laptop", at: [0, 0.6, -0.05] }] },
  { name: "3-11", place: "class", long: 4.4, film: true, cam: [3.6, 2.9, -1.6], look: [1.4, 0.4, 0.9], fov: 44, parts: { pippa: { at: [0.9, 0, 0.9], turn: 1.6, face: F.cold, head: [-0.8, 0.8, 0.2, 1.2], reach: { side: "R", when: [1.4, 2.2], way: [0.3, -0.2, 1] } } }, things: [{ it: "satchel", at: SATCHEL }, { it: "medal", at: [1.45, 0.75, 0.85], to: [1.85, 0.4, 0.75], go: [1.8, 2.8], until: 2.9 }] },
  { name: "3-12", place: "den", long: 4.6, cam: [0.35, 1.05, 1.3], camTo: [0.2, 1, 0.8], look: [0, 0.9, -0.75], fov: 34, parts: { chip: { at: [0, 0, -0.75], turn: 0.05, face: F.stare, then: [[2.6, F.sly]] } } },
];
