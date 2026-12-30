/**
 * What a Finiboo is, in every game: its element, five numbers, one power and a few words about it.
 *
 * A game never changes these. It reads them in one of three ways:
 *  - `rate(stats, { speed: 3, luck: 1 })` says how good this one is at what the game asks for, 0 to 1.
 *  - `matchup(a, b)` says who has the upper hand, from 1.5 to -1.5, going by their elements.
 *  - `power` says when something happens and what it does, in words any game can act on.
 * The card belongs to the Finiboo and goes with it in a swap. Its level is earned with one person, so a
 * game should reward levels with things to do and not with bigger numbers.
 */
import { roleForClan, type FamilyRole } from "../game/familyRoles";
import type { Fini } from "../game/run/roster";
import type { RarityId } from "../lib/packRarity";
import { GEN_ONE_WORDS } from "./genOneWords";

export type Element = "stone" | "spark" | "metal" | "earth" | "fire" | "light" | "sky" | "sugar" | "spore" | "leaf" | "water" | "shadow";
export type Family = Fini["family"];
export const STATS = ["health", "strength", "speed", "wits", "luck"] as const;
export type Stat = (typeof STATS)[number];
export type Stats = Record<Stat, number>;

/** Families have the first ten. Water and Shadow only come from a clan. */
export const ELEMENTS: Record<Element, { name: string; color: string; beats: readonly Element[] }> = {
  stone: { name: "Stone", color: "#8f86a3", beats: ["spark", "fire"] },
  spark: { name: "Spark", color: "#f0b400", beats: ["metal", "sky", "water"] },
  metal: { name: "Metal", color: "#5f8fa3", beats: ["earth", "stone"] },
  earth: { name: "Earth", color: "#b27b45", beats: ["leaf", "spore"] },
  fire: { name: "Fire", color: "#ee5a2b", beats: ["sugar", "leaf", "shadow"] },
  light: { name: "Light", color: "#e879c5", beats: ["earth", "sky", "shadow"] },
  sky: { name: "Sky", color: "#4f9be8", beats: ["fire", "spore"] },
  sugar: { name: "Sugar", color: "#fb7a8c", beats: ["light", "metal"] },
  spore: { name: "Spore", color: "#9a6fe0", beats: ["light", "sugar", "water"] },
  leaf: { name: "Leaf", color: "#35a866", beats: ["spark", "stone", "water"] },
  water: { name: "Water", color: "#2f7fd6", beats: ["fire", "stone", "metal"] },
  shadow: { name: "Shadow", color: "#4b3f6b", beats: ["sky", "spore", "sugar"] },
};

export const FAMILY_ELEMENT: Record<Family, Element> = {
  BTC: "stone", ETH: "spark", SOL: "metal", DOGE: "earth", BNB: "fire", UNI: "light", LINK: "sky", AVAX: "sugar", MATIC: "spore", XTZ: "leaf",
};

/** A clan brings a second element where it plainly has one. The others are twice as much of their family's. */
const CLANS: Partial<Record<Element, string>> = {
  stone: "Miners, Rock Warrior Dragons, Pebbles, Vitaliz, Clinkies, Crytelli, Bishops, Priests, Monks, Royals",
  spark: "Cosmi, Twinkles, Star Splats, Jingles, Swaggers, Loots, Matri, Frizzle Dragons",
  metal: "Soldiers, Arms of the State, Army, Police, Blades, Stabbies, Toolies, Tick-Tocks, Caltrac, Helycopters, Trumpet Kings, Beats, Hazelnut Units",
  earth: "Farmers, Cavemen Cuties, Cavemen Shamans, Cavemen Elders, Soil Dragons, Royal Earth, Workers, Feeders, Morechella, Stickies, Hunters",
  fire: "Cooks, Flame Dragons, Royal Fire, Suntran, Berserkers, Sunnies, Autumn Leafies",
  light: "Artists, Mystics, Rainbow Squad, Rainbow Warriors, Rainbow Splats, Funsies, Bloomers, Tulips, Pinken, Teachers, Transcenders",
  sky: "Breezy Dragons, Gusty Dragons, Royal Air, Pilots, Clouds, Vapor Ghosts, Students",
  sugar: "Candy Kids, Ice Cream Splats, Candy Splats, Creamies, Honey Monsters, Choccies, Yummies, Pop Pops, Strawberries, Raspberries",
  spore: "Enoki, Agaricaz, Polypore Dreamers, Hiratake Ancients",
  leaf: "Healthies, Leafies, Lushies, Nurses, Doctors",
  water: "Splash Dragons, Sea Dragons, Royal Water, Coral Kids, Oyster Lords, Sailers, Navy, Pirates, Swim Team, Inkcappers, Reedies, Flowsies, Coolers",
  shadow: "Death, Goth-WAVE, Inner Seers, Thieves, Sarks, Ginza, Boogies, Richies, Soldiers of Fate, Thorny Punks",
};
const CLAN_ELEMENT = new Map((Object.keys(CLANS) as Element[]).flatMap((e) => CLANS[e]!.split(", ").map((c) => [c, e] as const)));

/** Its family's element, then its clan's if that is another one. */
/** A new special whose elements come from its story, not from its clan. */
const OWN_ELEMENTS: Record<number, Element[]> = { 11820: ["stone", "shadow"], 11821: ["earth", "metal"] };
export function elementsOf(f: { family: Family; clan: string; tokenId?: number }): Element[] {
  const own = OWN_ELEMENTS[f.tokenId ?? -1];
  if (own) return own;
  const first = FAMILY_ELEMENT[f.family], second = CLAN_ELEMENT.get(f.clan.trim());
  return second && second !== first ? [first, second] : [first];
}

/** Above 0 when `a` has the upper hand over `b`. Families decide; a clan can add or take half as much. */
export function matchup(a: readonly Element[], b: readonly Element[]): number {
  const edge = (x: Element, y: Element) => +ELEMENTS[x].beats.includes(y) - +ELEMENTS[y].beats.includes(x);
  return edge(a[0], b[0]) + (a[1] || b[1] ? edge(a[1] ?? a[0], b[1] ?? b[0]) / 2 : 0);
}

const EVEN: Record<FamilyRole, Stats> = {
  tank: { health: 80, strength: 30, speed: 30, wits: 50, luck: 50 },
  striker: { health: 60, strength: 40, speed: 60, wits: 40, luck: 40 },
  healer: { health: 70, strength: 30, speed: 40, wits: 60, luck: 40 },
};
/** What each element is better and worse at. */
const LEAN: Record<Element, readonly [Stat, Stat]> = {
  stone: ["wits", "speed"], spark: ["speed", "luck"], metal: ["wits", "luck"], earth: ["luck", "wits"], fire: ["speed", "wits"], light: ["luck", "speed"],
  sky: ["speed", "wits"], sugar: ["luck", "wits"], spore: ["wits", "speed"], leaf: ["wits", "luck"], water: ["speed", "luck"], shadow: ["wits", "luck"],
};
/** Rarer ones are a little hardier and stronger. Kept small, so a common one can still win. */
const RARER: Record<RarityId, readonly [health: number, strength: number]> = { common: [0, 0], uncommon: [10, 0], rare: [10, 10], ultra: [20, 10], mythic: [20, 20] };

/** The most each number can be. */
export const FULL: Stats = { health: 120, strength: 99, speed: 99, wits: 99, luck: 99 };

/** A new special whose numbers would be wrong for who it is has two of them changed round. The sum stays the same. */
const CHANGED_ROUND: Record<number, readonly [Stat, Stat]> = { 11818: ["speed", "wits"], 11821: ["speed", "wits"] };
/** ed, 29 December 2026: Aliboo is a little stronger than others of her kind. baseUnit in game/dojo agrees. */
const STRONGER: Record<number, number> = { 11820: 10 };

/** Its five numbers. The same Finiboo always gets the same ones, and nobody needs to store them. */
export function statsOf(f: { tokenId: number; family: Family; clan: string }, rarity: RarityId): Stats {
  const s = { ...EVEN[roleForClan(f.clan)] }, own = elementsOf(f);
  own.forEach((e, i) => { const [up, down] = LEAN[e]; s[up] += i ? 5 : 10; s[down] -= i ? 5 : 10; });
  s.health += RARER[rarity][0];
  s.strength += RARER[rarity][1];
  // Twenty points shared out by its number, so no two are quite alike. At most nine each: the tens above stay true.
  let seed = Math.imul(f.tokenId + 1, 2654435761) >>> 0;
  const more: Stats = { health: 0, strength: 0, speed: 0, wits: 0, luck: 0 };
  for (let left = 20; left; ) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const at = STATS[(seed >>> 16) % 5];
    if (more[at] < 9) { more[at]++; left--; }
  }
  for (const k of STATS) s[k] = Math.min(FULL[k], s[k] + more[k]);
  s.strength += STRONGER[f.tokenId] ?? 0;
  const [a, b] = CHANGED_ROUND[f.tokenId] ?? [];
  if (a && b) [s[a], s[b]] = [s[b], s[a]];
  return s;
}

/** How good it is at what a game asks for, 0 to 1. A race might ask for `{ speed: 3, luck: 1 }`, a quiz for `{ wits: 1 }`. */
export function rate(s: Stats, asks: Partial<Stats>): number {
  let sum = 0, all = 0;
  for (const k of STATS) { sum += (s[k] / FULL[k]) * (asks[k] ?? 0); all += asks[k] ?? 0; }
  return all ? sum / all : 0;
}

export interface Power { id: string; name: string; when: "start" | "once"; does: "block" | "first" | "recover" | "double" | "cheer" | "share" | "take" | "give"; words: string }
const POWERS: Record<FamilyRole, Power> = {
  tank: { id: "shell_up", name: "Shell Up", when: "start", does: "block", words: "Shrugs off the first thing that hits it." },
  striker: { id: "first_bounce", name: "First Bounce", when: "start", does: "first", words: "Gets its move in before anyone is ready." },
  healer: { id: "tea_time", name: "Tea Time", when: "start", does: "recover", words: "Sits down with a cup and gets its strength back." },
};
const SPECIALS: Partial<Record<RarityId, Power>> = {
  rare: { id: "bubble", name: "Bubble Guard", when: "once", does: "block", words: "Once a game, blocks whatever comes next." },
  ultra: { id: "rainbow", name: "Rainbow Burst", when: "once", does: "double", words: "Once a game, does something twice as hard." },
  mythic: { id: "crown", name: "Crown Cheer", when: "once", does: "cheer", words: "Once a game, picks up the whole team." },
};
/** A few new specials have a power nobody else has, in place of the one their rarity brings. */
const OWN: Record<number, Power> = {
  11818: { id: "share", name: "Fair Shares", when: "once", does: "share", words: "Once a game, evens things out with someone who has more." },
  11820: { id: "take", name: "Light Paws", when: "once", does: "take", words: "Once a game, takes someone's best chip and gets stronger." },
  11821: { id: "give", name: "Best Chip", when: "once", does: "give", words: "Once a game, makes a teammate a chip that makes them stronger." },
};
export const powersOf = (f: { clan: string; tokenId?: number }, rarity: RarityId): Power[] => {
  const own = OWN[f.tokenId ?? -1] ?? SPECIALS[rarity];
  return [POWERS[roleForClan(f.clan)], ...(own ? [own] : [])];
};

const FAMILY_WORDS: Record<Family, string> = {
  BTC: "Keeplings lock the door, check it, then go back and check it again.",
  ETH: "Starpuffs are always about to leave for somewhere further away.",
  SOL: "Bleepers read the manual. Then they correct it.",
  DOGE: "Woofers have a job, a uniform and no idea what the job is.",
  BNB: "Drakelings sneeze carefully indoors.",
  UNI: "Sparklehorns can't hide. They have tried.",
  LINK: "Skylings look down on everyone, but only because of where they live.",
  AVAX: "Gumdrops stick to people. It's a compliment.",
  MATIC: "Toadstools come up overnight and act as if they were always there.",
  XTZ: "Mosslings never hurry. Moss doesn't.",
};
/** `{name}`: what its own person calls it. */
const WORDS: Record<number, string> = {
  1077: "Guards a gate that nobody has used in years. Says that's how you know it's working.",
  1029: "Has never followed a recipe to the end. Has never needed to.",
  1081: "Paints everyone it meets. Rarely shows them.",
  1068: "Grew its own crystals and is modest about it for up to a minute.",
  1046: "Arrives late, leaves early, and is all anyone talks about.",
  1045: "Goes round things twice before deciding if it likes them.",
  121: "Plays one note at a time and lets you think about it.",
  1083: "Tips well. Keeps every receipt.",
  1024: "Reads ahead, then pretends to be surprised.",
  1179: "Leaves a window open wherever it goes.",
  1095: "Was asked to blow out a candle once. It's still brought up.",
  10: "Can find the only puddle in a dry street.",
  1214: "Was plain white until lunch. Won't say what lunch was.",
  1004: "Glows slightly when it's right about something.",
  1052: "Smells of peppermint. Denies it.",
  1075: "Remembers your password. Is disappointed in it.",
  1145: "Only comes out after dark, and knows every shortcut home.",
  1030: "Sees the world in squares and finds it tidier that way.",
  1563: "Nobody has seen it arrive. It's just there, and it's a bit cooler.",
  1071: "Up at five every day. Assumes you are too.",
  1565: "Knows how this ends. Won't spoil it.",
  1207: "Mostly air, if you ask a scientist. {name} doesn't ask scientists.",
  112: "Laughs first and finds out why later.",
  1020: "Goes quiet in warm rooms.",
  2078: "Will not discuss anything until everyone has eaten.",
  1003: "Grew up under the sea and still waves with everything it has.",
  1034: "Hard to find, worth the trouble, and aware of both.",
  1039: "Uncurls a little more each time you visit.",
  1251: "Bends in every argument and is still standing at the end.",
  11818: "Woofers of the world, unite! You have nothing to lose but your leads.",
  11820: "Who are you calling honey, honey?",
  11821: "Intelligence is becoming cheap as honey.",
  1: "Number one of ten thousand. Mentions it about once a day.",
};
export const wordsAbout = (f: { tokenId: number; family: Family; name: string }) => (WORDS[f.tokenId] ?? GEN_ONE_WORDS[f.tokenId] ?? FAMILY_WORDS[f.family]).replaceAll("{name}", f.name);
