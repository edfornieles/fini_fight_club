/** Places painted as pictures: how each was cut, and where its pieces stand. All positions are in the picture's own pixels. */
import type { LandName } from "../scenes";
import berlinBox from "./berlin/layers.json";
import londonBox from "./london/layers.json";
import losAngelesBox from "./los-angeles/layers.json";
import newYorkBox from "./new-york/layers.json";
import parisBox from "./paris/layers.json";
import shanghaiBox from "./shanghai/layers.json";

const files = import.meta.glob<string>("./*/*.webp", { eager: true, import: "default" });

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
const AFAR = 1.9;
type Stir = NonNullable<Layer["stir"]>;
/** What differs from one city to the next. The layers themselves are the same everywhere: a street corner each side, a wall, two boats, the far bank. */
type City = {
  boxes: unknown; wall: number; canopy: { cut: Box; tall: number };
  left: { foot: [number, number][]; stir: Stir; tall: number }; right: { foot: [number, number][]; stir: Stir; tall: number };
  smoke?: PictureOf["smoke"]; lamps: PictureOf["lamps"];
};
function city(name: LandName, { boxes, wall, canopy, left, right, smoke, lamps }: City): PictureOf {
  const at = boxes as Record<string, Box>, url = (piece: string) => files[`./${name}/${piece}.webp`], far = { eye: AFAR, tall: -2.6 };
  return {
    from: 11, eye: 2.66, horizon: 806, middle: 1500, lens: 2500,
    ground: { url: url("ground"), lit: url("ground-lit"), box: at.ground ?? [-9, -4.3, 9, 6.4] },
    layers: [
      { url: url("sky"), box: at.sky, depth: 43, ...far, sky: true },
      { url: url("river"), lit: url("river-lit"), box: at.river, depth: 40.2, ...far, water: true },
      { url: url("far"), lit: url("far-lit"), box: at.far, depth: 40, ...far },
      { url: url("skiff"), box: at.skiff, depth: 38, ...far, rides: [1.1, 97] },
      { url: url("barge"), box: at.barge, depth: 36, ...far, rides: [-0.8, 71] },
      { url: url("wall"), box: at.wall, depth: wall, low: 0.66, tall: -2.3 },
      { url: url("left"), lit: url("left-lit"), box: at.left, ...left },
      { url: url("right"), lit: url("right-lit"), box: at.right, ...right },
      { url: url("left"), box: at.left, ...canopy, depth: 13, lift: -1.8, only: true, stir: [[1150, 200, 560, 420, 6]] },
    ],
    smoke, birds: { y: 8.4, z: -27 }, lamps,
  };
}
export const PICTURES: Partial<Record<LandName, PictureOf>> = {
  london: city("london", {
    boxes: londonBox, wall: 15, canopy: { cut: [610, 0, 1580, 640], tall: 2.1 },
    left: { tall: 3, foot: [[0, 1590], [310, 1590], [380, 1390], [640, 1330], [810, 1270], [900, 1250]], stir: [[1150, 200, 560, 420, 5], [560, 180, 420, 420, 3.5], [640, 940, 170, 260, 2.5], [230, 1330, 160, 200, 2]] },
    right: { tall: -2.45, foot: [[2070, 1290], [2300, 1320], [2330, 1400], [2580, 1450], [2720, 1480], [2880, 1660]], stir: [[2740, 700, 230, 190, 5], [2460, 420, 200, 420, 2.5], [2660, 1080, 200, 170, 3], [2800, 1000, 110, 260, 4]] },
    smoke: [[-8.6, 3.1, -28.6], [9.7, 3.9, -28.6]], lamps: [[-3.6, 2.4, 0.6], [3.5, 2.9, -1.6]],
  }),
  "new-york": city("new-york", {
    boxes: newYorkBox, wall: 15.4, canopy: { cut: [610, 0, 1580, 600], tall: 2.1 },
    left: { tall: 2.05, foot: [[0, 1590], [200, 1590], [360, 1500], [640, 1405], [840, 1365]], stir: [[1150, 200, 560, 420, 5], [560, 180, 420, 420, 3.5], [660, 880, 200, 160, 2.5], [260, 900, 260, 160, 2]] },
    right: { tall: -2.45, foot: [[2100, 1250], [2170, 1310], [2380, 1370], [2580, 1410], [2880, 1410]], stir: [[2230, 230, 90, 130, 4], [2640, 760, 220, 300, 2.5], [2820, 1150, 140, 240, 3]] },
    lamps: [[-3.6, 2.4, 0.6], [3.5, 2.9, -1.6]],
  }),
  shanghai: city("shanghai", {
    boxes: shanghaiBox, wall: 15, canopy: { cut: [600, 0, 1500, 500], tall: 1.35 },
    left: { tall: 2.55, foot: [[0, 1580], [160, 1570], [340, 1490], [520, 1435], [740, 1380], [880, 1300]], stir: [[1100, 160, 560, 380, 5], [500, 180, 420, 380, 3.5], [190, 640, 90, 120, 2.5], [654, 690, 60, 100, 2.5]] },
    right: { tall: -2.45, foot: [[2130, 1290], [2220, 1300], [2440, 1390], [2640, 1450], [2880, 1540]], stir: [[2620, 300, 260, 300, 4], [2760, 620, 130, 160, 5], [2700, 1050, 200, 240, 3]] },
    lamps: [[-3.6, 2.4, 0.6], [3.4, 2.7, -1.2]],
  }),
  berlin: city("berlin", {
    boxes: berlinBox, wall: 14.3, canopy: { cut: [610, 0, 1580, 560], tall: 1.9 },
    left: { tall: 3, foot: [[0, 1738], [170, 1716], [330, 1575], [470, 1490], [560, 1385], [680, 1315], [800, 1300]], stir: [[1150, 160, 560, 380, 5], [560, 260, 300, 300, 3.5], [360, 920, 150, 130, 2.5], [620, 1080, 130, 160, 2.5], [120, 1380, 140, 140, 2]] },
    right: { tall: -2.45, foot: [[2270, 1440], [2390, 1480], [2510, 1510], [2590, 1590], [2880, 1730]], stir: [[2380, 350, 130, 480, 4], [2720, 720, 180, 220, 3], [2470, 1020, 130, 200, 3], [2560, 1290, 160, 110, 2.5]] },
    lamps: [[-4, 3.6, 0.6], [4.2, 3.8, -1.6]],
  }),
  "los-angeles": city("los-angeles", {
    boxes: losAngelesBox, wall: 15, canopy: { cut: [610, 0, 1580, 560], tall: 1.9 },
    left: { tall: 2.8, foot: [[0, 1385], [130, 1380], [250, 1345], [360, 1340], [480, 1290], [600, 1285], [700, 1255]], stir: [[1150, 160, 640, 400, 5], [560, 200, 340, 330, 3.5], [110, 1120, 120, 130, 2.5], [640, 1130, 70, 100, 2.5]] },
    right: { tall: -2.45, foot: [[2260, 1325], [2350, 1410], [2520, 1465], [2660, 1515], [2760, 1560], [2880, 1580]], stir: [[2640, 400, 160, 520, 4], [2820, 130, 90, 220, 4], [2380, 1100, 130, 160, 3], [2780, 1250, 130, 260, 3]] },
    lamps: [[-4.4, 2.6, 0.2], [4, 3.4, -1.6]],
  }),
  paris: city("paris", {
    boxes: parisBox, wall: 15, canopy: { cut: [610, 0, 1580, 560], tall: 1.9 },
    left: { tall: 2.8, foot: [[0, 1565], [300, 1500], [370, 1480], [410, 1385], [560, 1350], [630, 1335], [690, 1240], [780, 1235]], stir: [[1150, 160, 640, 400, 5], [560, 300, 300, 260, 3.5], [560, 1050, 130, 170, 2.5], [700, 1040, 90, 110, 2.5]] },
    right: { tall: -2.45, foot: [[2208, 1315], [2300, 1330], [2560, 1410], [2880, 1530]], stir: [[2400, 560, 170, 420, 3.5], [2320, 980, 140, 170, 3], [2620, 1060, 130, 130, 2.5]] },
    lamps: [[-4.4, 2.4, 0.2], [3.2, 4.2, -1.6]],
  }),
};
