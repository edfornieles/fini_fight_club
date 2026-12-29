// Who is up there. The Big Sulk runs in a frame of its own (play/sulk.html); the page around it, SulkPage.tsx, says whose Finiboos
// they are through window.sulkHost. The numbers come off their cards: speed = how fast they throw, strength = how much each star
// cheers, luck = how often a big one comes out, health = how quickly they dry off. Each has its own colour of star and one star move.
import { roster } from "../game/run/roster";
import { clanColor } from "../lib/clanColor";
import { displayFiniName } from "../state/finiNamesStore";
import { statsOf } from "../world/cards";
import { rarityForFini } from "../lib/packRarity";

/** The page around the game. */
export const host = window.parent !== window ? window.parent.sulkHost ?? null : null;

/** The first ten to fly, with colours picked by hand. They fill the empty places, and newcomers choose from them. */
const FIRST = {
  1004: ["comet", "gold", [1, 0.78, 0.22]], 1563: ["shower", "sky blue", [0.62, 0.85, 1]], 1095: ["beam", "flame orange", [1, 0.42, 0.16]], 1034: ["shower", "violet", [0.68, 0.4, 1]], 1052: ["comet", "candy pink", [1, 0.45, 0.58]],
  1024: ["comet", "red", [1, 0.28, 0.26]], 1071: ["beam", "sunshine yellow", [1, 0.93, 0.35]], 1565: ["beam", "moon silver", [0.82, 0.86, 1]], 1068: ["comet", "crystal blue", [0.42, 0.95, 0.95]], 1039: ["shower", "leaf green", [0.5, 0.95, 0.4]],
};
const ORDER = [1004, 1563, 1095, 1034, 1052, 1024, 1071, 1565, 1068, 1039];
const WORDS = [[18, "red"], [42, "orange"], [66, "yellow"], [160, "green"], [195, "turquoise"], [250, "blue"], [292, "violet"], [345, "pink"], [361, "red"]];
/** A star in the colour of its clan, made bright enough to shine. */
function starColour(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), top = Math.max(r, g, b), d = top - Math.min(r, g, b);
  if (d < 0.06) return ["silver", [0.86, 0.89, 1]];
  const h = ((top === r ? (g - b) / d : top === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360, f = (n) => { const k = (n + h / 30) % 12; return 0.64 - 0.34 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [WORDS.find(([to]) => h < to)[1], [f(0), f(8), f(4)]];
}
const ROLE = { tank: "beam", striker: "comet", healer: "shower" };
function flyer(id) {
  const f = roster.find((x) => x.tokenId === id); if (!f) return null;
  const [move, hue, tint] = FIRST[id] ?? [ROLE[f.role], ...starColour(clanColor(f.clan))], { speed, strength, luck, health } = statsOf(f, rarityForFini(f).id);
  return { id, name: displayFiniName(f), tint, hue, move, speed, strength, luck, health };
}
const theirs = (host?.team ?? []).map(flyer).filter(Boolean);
/** How many of the team you can fly as: your own, or anyone if you have none yet. */
export const YOURS = theirs.length || ORDER.length;
export const TEAM = theirs.length ? [...theirs, ...ORDER.filter((id) => !theirs.some((t) => t.id === id)).map(flyer)].slice(0, Math.max(5, theirs.length)) : ORDER.map(flyer);
/** The star moves, in the words on the button and under the picture. */
export const MOVES = { comet: ["Comet", "one huge star that goes through everything"], shower: ["Starfall", "a shower that finds every cloud"], beam: ["Sunbeam", "a beam of light that follows you"] };
