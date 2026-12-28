/**
 * Gear from the Pantry, and what each piece does in every game: the one list
 * they all read. Put one piece on a Finiboo and it helps in battles and races.
 * It lasts one battle cup, which matters more, or GEAR_RACES races.
 * Paid for with Stars earned by playing, never real money.
 */
import type { DojoUnit } from "./dojo/types";

export type GearId = "acornhelm" | "teacosy" | "chiliscarf" | "berrypack" | "starboots";
/** A small help in a race, never enough to decide one. Each piece sets one of these. */
export type RaceGear = {
  /** Seconds added to the boost from a well timed start. */
  start?: number;
  /** How many bumps barely slow them. */
  guard?: number;
  /** Time spent slowed by a bump is multiplied by this. */
  recover?: number;
  /** Seconds added to the biggest drift boost. */
  drift?: number;
  /** Stars already counted towards the first star turbo. */
  stars?: number;
};
/** A small help in a battle. */
export type BattleGear = {
  atk?: number;
  hp?: number;
  /** Works like carrying this snack. */
  held?: DojoUnit["held"];
  /** What each attack adds to the Mega bar, instead of the usual MEGA_FILL. */
  fill?: number;
};
/** `words` is what players read. */
export type GearDef = { id: GearId; name: string; price: number; battle: { words: string } & BattleGear; race: { words: string } & RaceGear };

export const GEAR: Record<GearId, GearDef> = {
  starboots: { id: "starboots", name: "Star Boots", price: 60, race: { words: "Faster start", start: 0.6 }, battle: { words: "+1 attack, +1 health", atk: 1, hp: 1 } },
  acornhelm: { id: "acornhelm", name: "Acorn Helmet", price: 40, race: { words: "Shrugs off the first bump", guard: 1 }, battle: { words: "Blocks the first hit", held: "acorn" } },
  teacosy: { id: "teacosy", name: "Tea Cosy Cape", price: 35, race: { words: "Recovers faster from bumps", recover: 0.75 }, battle: { words: "Steady Mega bar, +5 health", held: "chamomile" } },
  chiliscarf: { id: "chiliscarf", name: "Chili Scarf", price: 35, race: { words: "Longer boost from a big slide", drift: 0.2 }, battle: { words: "Mega bar fills faster", fill: 100 } },
  berrypack: { id: "berrypack", name: "Berry Backpack", price: 30, race: { words: "First star turbo comes sooner", stars: 1 }, battle: { words: "+2 health", hp: 2 } },
};
/** Races one piece lasts. A battle cup uses it up at once. */
export const GEAR_RACES = 10;
export const GEAR_LIST = Object.values(GEAR);
/** The most stat points (⚔ + ♥) one piece of gear adds; matchmaking allows for it. */
export const GEAR_MAX_BONUS = Math.max(...GEAR_LIST.map((g) => (g.battle.atk ?? 0) + (g.battle.hp ?? 0)));

/** Put each Fini's gear onto their battle unit. */
export function applyGear(team: DojoUnit[], equipped: Partial<Record<number, GearId>>): DojoUnit[] {
  return team.map((u) => {
    const g = equipped[u.tokenId] ? GEAR[equipped[u.tokenId]!].battle : null;
    if (!g) return u;
    const hp = u.hp + (g.hp ?? 0);
    return { ...u, atk: u.atk + (g.atk ?? 0), hp, maxHp: (u.maxHp ?? u.hp) + (g.hp ?? 0), held: g.held ?? u.held, fill: g.fill };
  });
}
