/** The seven lights of a day, as a painter would mix them: a thing's own colour is only ever chosen once, and the light does the rest. */
import { Color, SRGBColorSpace } from "three";
import type { DayPart } from "../../../lib/dayparts";

type Mix = {
  /** High, middle, and by the horizon. */
  sky: [string, string, string];
  /** Belly, body and lit crown. */
  cloud: [string, string, string];
  /** What the air does to things far away. */
  haze: string;
  /** What sunlight, and shade, do to a colour. */
  sun: string; dark: string;
  /** How many lamps are on, 0 to 1. */
  lamp: number;
};
export const MIX: Record<DayPart, Mix> = {
  first: { sky: ["#5d6fb8", "#d7a5c6", "#ffd9cf"], cloud: ["#9a92c8", "#e9b3c8", "#ffe9df"], haze: "#e6bccb", sun: "#ffdfe0", dark: "#8286bd", lamp: 0.55 },
  morning: { sky: ["#4a9be0", "#97d0ee", "#fff0d8"], cloud: ["#a9c2e6", "#ecebf4", "#fffdf4"], haze: "#dfe6e6", sun: "#fff6de", dark: "#8ea3cf", lamp: 0 },
  day: { sky: ["#2f86dc", "#6fbcf0", "#d9f2ee"], cloud: ["#9dbfe6", "#e0edfa", "#ffffff"], haze: "#bfe0ee", sun: "#fffdf0", dark: "#8099cf", lamp: 0 },
  golden: { sky: ["#5f9fd2", "#ffd29a", "#ffeab4"], cloud: ["#c99cb0", "#ffcb97", "#fff3cc"], haze: "#f8d3a2", sun: "#ffe7ab", dark: "#a1829f", lamp: 0.35 },
  dusk: { sky: ["#6a78c9", "#eda8b4", "#ffe2b0"], cloud: ["#a88fc4", "#f3b9b6", "#ffe9cf"], haze: "#eab4b8", sun: "#ffd3b4", dark: "#8573b4", lamp: 0.8 },
  evening: { sky: ["#1f2c6b", "#584f9e", "#c78fb0"], cloud: ["#443f83", "#75609f", "#b58ab8"], haze: "#8b72ae", sun: "#a49ada", dark: "#494790", lamp: 1 },
  night: { sky: ["#16275c", "#33509a", "#7f9bd0"], cloud: ["#3a4f8c", "#5d76b4", "#a3b8e6"], haze: "#5674b4", sun: "#93a9ec", dark: "#3c4d92", lamp: 0.9 },
};

type RGB = [number, number, number];
const read = new Map<string, RGB>();
/** A colour as it should look on screen, 0 to 1. */
export function rgb(c: string): RGB {
  let v = read.get(c);
  if (!v) { const o = { r: 0, g: 0, b: 0 }; new Color(c).getRGB(o, SRGBColorSpace); read.set(c, (v = [o.r, o.g, o.b])); }
  return v;
}
export const css = ([r, g, b]: RGB, a = 1) => `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${a})`;
export const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

const GRASS: Partial<Record<DayPart, [string, number]>> = { first: ["#84e09c", 0.5], dusk: ["#74dc94", 0.62], evening: ["#58c8a4", 0.72], night: ["#58c8a0", 0.45] };

export class Light {
  readonly mix: Mix;
  /** The side the sun is on: it comes up on the right and goes down on the left. */
  readonly from: 1 | -1;
  private readonly sun: RGB; private readonly dark: RGB; private readonly haze: RGB;
  constructor(readonly part: DayPart, readonly snow = false) {
    this.mix = MIX[part];
    this.from = part === "first" || part === "morning" ? 1 : -1;
    this.sun = rgb(this.mix.sun); this.dark = rgb(this.mix.dark); this.haze = rgb(this.mix.haze);
  }
  get starry() { return this.part === "night" ? 1 : this.part === "evening" ? 0.45 : 0; }
  /** How much of that light reaches open ground. */
  get open() { return this.starry ? 0.58 : this.part === "first" || this.part === "dusk" ? 0.76 : 0.9; }
  /** Grass by a purple or pink light would go to mud, so it is painted greener or bluer to begin with. */
  grass(own: RGB, k: number) {
    const [c, much] = GRASS[this.part] ?? ["#ffffff", 0];
    return this.tone(mix(own, rgb(c), much), k);
  }
  /** `k` is how much sun it gets, 0 (shade) to 1; `far` how much air is in front of it, 0 to 1. */
  tone(c: string | RGB, k: number, far = 0): RGB {
    const own = typeof c === "string" ? rgb(c) : c, l = mix(this.dark, this.sun, Math.max(0, Math.min(1, k)));
    return mix([own[0] * l[0], own[1] * l[1], own[2] * l[2]], this.haze, far);
  }
  of(c: string | RGB, k: number, far = 0, a = 1) { return css(this.tone(c, k, far), a); }
}
