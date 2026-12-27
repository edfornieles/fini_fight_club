/** Places painted as pictures: how each was cut, and where its pieces stand. All positions are in the picture's own pixels. */
import type { LandName } from "../scenes";
import box from "./london/layers.json";
import barge from "./london/barge.webp";
import far from "./london/far.webp";
import farLit from "./london/far-lit.webp";
import ground from "./london/ground.webp";
import groundLit from "./london/ground-lit.webp";
import left from "./london/left.webp";
import leftLit from "./london/left-lit.webp";
import right from "./london/right.webp";
import rightLit from "./london/right-lit.webp";
import river from "./london/river.webp";
import riverLit from "./london/river-lit.webp";
import skiff from "./london/skiff.webp";
import sky from "./london/sky.webp";
import wall from "./london/wall.webp";

type Box = [x0: number, y0: number, x1: number, y1: number];
export type Layer = {
  url: string; lit?: string; box: Box;
  /** How far off it stands; or, if its things stand at different distances, `foot`: where they touch the ground, from left to right. */
  depth?: number; foot?: [x: number, y: number][];
  /** Eye level for this layer, where it isn't the painter's. */
  eye?: number;
  /** Built this much lower than painted, so a small someone can see over it. */
  low?: number;
  /** Metres it moves on an upright phone, sideways and up, so that it can be seen there. `only` there: a second piece of a picture, cut out by `cut`. */
  tall?: number; lift?: number; only?: boolean; cut?: Box;
  sky?: boolean; water?: boolean;
  /** Leaves and washing that stir: middle, reach, and how many pixels. */
  stir?: [x: number, y: number, rx: number, ry: number, much: number][];
  /** A boat: how many metres it wanders, and in how many seconds. */
  rides?: [number, number];
};
export type PictureOf = {
  /** Where the painter stood (z and eye level, in metres), the eye level and middle of the picture, and its lens in pixels. */
  from: number; eye: number; horizon: number; middle: number; lens: number;
  ground: { url: string; lit: string; box: Box }; layers: Layer[];
  smoke?: [number, number, number][]; birds?: { y: number; z: number }; lamps?: [number, number, number][];
};
const at = box as unknown as Record<string, Box>, AFAR = 1.9;
const london: PictureOf = {
  from: 11, eye: 2.66, horizon: 806, middle: 1500, lens: 2500,
  ground: { url: ground, lit: groundLit, box: [-9, -4.3, 9, 6.4] },
  layers: [
    { url: sky, box: at.sky, depth: 43, eye: AFAR, tall: -2.6, sky: true },
    { url: river, lit: riverLit, box: at.river, depth: 40.2, eye: AFAR, tall: -2.6, water: true },
    { url: far, lit: farLit, box: at.far, depth: 40, eye: AFAR, tall: -2.6 },
    { url: skiff, box: at.skiff, depth: 38, eye: AFAR, tall: -2.6, rides: [1.1, 97] },
    { url: barge, box: at.barge, depth: 36, eye: AFAR, tall: -2.6, rides: [-0.8, 71] },
    { url: wall, box: at.wall, depth: 15, low: 0.66, tall: -2.3 },
    { url: left, lit: leftLit, tall: 3, box: at.left, foot: [[0, 1590], [310, 1590], [380, 1390], [640, 1330], [810, 1270], [900, 1250]], stir: [[1150, 200, 560, 420, 5], [560, 180, 420, 420, 3.5], [640, 940, 170, 260, 2.5], [230, 1330, 160, 200, 2]] },
    { url: right, lit: rightLit, tall: -2.45, box: at.right, foot: [[2070, 1290], [2300, 1320], [2330, 1400], [2580, 1450], [2720, 1480], [2880, 1660]], stir: [[2740, 700, 230, 190, 5], [2460, 420, 200, 420, 2.5], [2660, 1080, 200, 170, 3], [2800, 1000, 110, 260, 4]] },
    { url: left, box: at.left, cut: [610, 0, 1580, 640], depth: 13, tall: 2.1, lift: -1.8, only: true, stir: [[1150, 200, 560, 420, 6]] },
  ],
  smoke: [[-8.6, 3.1, -28.6], [9.7, 3.9, -28.6]], birds: { y: 8.4, z: -27 }, lamps: [[-3.6, 2.4, 0.6], [3.5, 2.9, -1.6]],
};
export const PICTURES: Partial<Record<LandName, PictureOf>> = { london };
