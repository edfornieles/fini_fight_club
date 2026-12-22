/**
 * Who beats who. Every family is strong against two others and weak against
 * two others, and the reasons are things a child can guess.
 */
import type { DojoUnit } from "./types";

export type Family = DojoUnit["family"];

export const STRONG = 1.5;
export const WEAK = 0.67;

export const BEATS: Record<Family, readonly { family: Family; why: string }[]> = {
  BTC: [{ family: "ETH", why: "Shields block lightning" }, { family: "BNB", why: "Brave knights tame dragons" }],
  ETH: [{ family: "SOL", why: "Lightning scrambles gadgets" }, { family: "LINK", why: "Rockets zoom past the clouds" }],
  SOL: [{ family: "DOGE", why: "Bleeps startle puppies" }, { family: "BTC", why: "Gadgets pick castle locks" }],
  DOGE: [{ family: "XTZ", why: "Puppies run off with sticks" }, { family: "MATIC", why: "Puppies dig up mushrooms" }],
  BNB: [{ family: "AVAX", why: "Dragon breath melts sweets" }, { family: "XTZ", why: "Dragon breath singes leaves" }],
  UNI: [{ family: "DOGE", why: "Unicorns gallop faster than puppies" }, { family: "LINK", why: "Rainbows brighten cloudy skies" }],
  LINK: [{ family: "BNB", why: "Rain puts out dragon fire" }, { family: "MATIC", why: "Sunshine dries out mushrooms" }],
  AVAX: [{ family: "UNI", why: "Unicorns can’t resist sweets" }, { family: "SOL", why: "Sticky gum jams gadgets" }],
  MATIC: [{ family: "UNI", why: "Spores tickle unicorn noses" }, { family: "AVAX", why: "Dusty spores stop gum sticking" }],
  XTZ: [{ family: "ETH", why: "Trees soak up lightning" }, { family: "BTC", why: "Vines climb castle walls" }],
};

export const FAMILIES = Object.keys(BEATS) as Family[];

/** Why `a` is strong against `b`, or undefined if it is not. */
export const whyStrong = (a: Family, b: Family) => BEATS[a].find((x) => x.family === b)?.why;

/** How hard `attacker` hits `defender`. */
export function familyMultiplier(attacker: Family, defender: Family): number {
  if (whyStrong(attacker, defender)) return STRONG;
  if (whyStrong(defender, attacker)) return WEAK;
  return 1;
}
