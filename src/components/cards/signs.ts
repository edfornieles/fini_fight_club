/** The shapes on a card: one for each element and one for each rarity. Drawn as SVG on the page and on a canvas for the cards in a pack. */
import type { RarityId } from "../../lib/packRarity";
import type { Element } from "../../world/cards";

/** White on the element's colour, in a box of 24. */
export const SHAPES: Record<Element, string> = {
  stone: "M8 6.6 14.6 5l4.6 5-1.7 7.4L9.7 19 5 13.6z",
  spark: "M13.4 3.6 6.2 13.3h4.6l-1.5 7.1 8-10.3h-4.9z",
  metal: "M12 4.2l6.8 3.9v7.8L12 19.8l-6.8-3.9V8.1zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  earth: "M3.8 17.6 9.6 7.2l3.4 5.6 2-2.8 5.2 7.6z",
  fire: "M12.4 3.6c.6 3.2 5.4 5.3 5.4 10.2a5.8 5.8 0 0 1-11.6 0c0-2.2 1.1-3.8 2.3-5 .2 1.300.7 2.100 1.600 2.600.300-2.900 1-5.500 2.300-7.800z",
  light: "M12 3.4l2 6.600 6.600 2-6.600 2-2 6.600-2-6.600-6.600-2 6.600-2z",
  sky: "M7.600 17.800a3.900 3.900 0 0 1-.4-7.800 5.200 5.200 0 0 1 9.900 1.100 3.400 3.400 0 0 1-.4 6.700z",
  sugar: "M8.600 8.600a4.800 4.800 0 0 1 6.800 6.800 4.800 4.800 0 0 1-6.800-6.800zM8 7.900 4 7.300l3.300 3.300zM16 16.100l4 .6-3.300-3.300z",
  spore: "M4.200 12.200a7.800 7.300 0 0 1 15.600 0c0 1.200-3 1.700-5.200 1.800l.6 4.400a3.200 2 0 0 1-6.400 0l.6-4.400c-2.200-.1-5.200-.6-5.200-1.800z",
  leaf: "M19.200 4.800c.6 7.600-2.700 12.600-8.400 12.600-1.200 0-2.200-.3-3-.8l-2 2.600-1.500-1.100 2.200-2.900C3.700 9.600 9.600 5 19.200 4.800z",
  water: "M12 3.600c3.300 4 5.700 7.200 5.700 10.300a5.700 5.700 0 0 1-11.400 0c0-3.100 2.400-6.300 5.700-10.300z",
  shadow: "M14.800 4.300a8 8 0 1 0 5.100 11.200 6.700 6.700 0 0 1-5.100-11.200z",
};

/** How rare it is, in one sign: a dot, a diamond, a star, two stars, a crown of three. */
const STAR = "M0-5 1.5-1.6 5-1.3 2.3 1 3.1 4.6 0 2.7-3.1 4.6-2.3 1-5-1.3-1.5-1.6Z";
export const SIGNS: Record<RarityId, [path: string, at: number[]]> = { common: ["M-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0", [0]], uncommon: ["M0-5 4.4 0 0 5-4.4 0Z", [0]], rare: [STAR, [0]], ultra: [STAR, [-5.5, 5.5]], mythic: [STAR, [-11, 0, 11]] };

const QUIET: Element[] = ["stone", "metal", "shadow"];
/** Of its elements, the one whose colour makes the better light. */
export const brightest = (own: readonly Element[]) => own.find((e) => !QUIET.includes(e)) ?? own[own.length - 1];
