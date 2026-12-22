/**
 * Battle gear from the Pantry shop. Put one piece on a Fini and it changes
 * their stats for the next cup they enter; the gear is used up when the cup
 * starts. Paid for with ⭐ earned by playing, never real money.
 */
import type { DojoUnit } from "./dojo/types";

export type GearId = "acornhelm" | "teacosy" | "chiliscarf" | "berrypack" | "starboots";
export type GearDef = { id: GearId; icon: string; name: string; price: number; effect: string; atk?: number; hp?: number; held?: DojoUnit["held"] };

export const GEAR: Record<GearId, GearDef> = {
  acornhelm: { id: "acornhelm", icon: "⛑️", name: "Acorn Helmet", price: 40, effect: "Blocks the first hit", held: "acorn" },
  teacosy: { id: "teacosy", icon: "🫖", name: "Tea Cosy Cape", price: 35, effect: "+3 ♥ after the first hurt", held: "chamomile" },
  chiliscarf: { id: "chiliscarf", icon: "🧣", name: "Chili Scarf", price: 35, effect: "+1 ⚔ attack", atk: 1 },
  berrypack: { id: "berrypack", icon: "🎒", name: "Berry Backpack", price: 30, effect: "+2 ♥ health", hp: 2 },
  starboots: { id: "starboots", icon: "👢", name: "Star Boots", price: 60, effect: "+1 ⚔ and +1 ♥", atk: 1, hp: 1 },
};
export const GEAR_LIST = Object.values(GEAR);
/** The most stat points (⚔ + ♥) one piece of gear adds; matchmaking allows for it. */
export const GEAR_MAX_BONUS = Math.max(...GEAR_LIST.map((g) => (g.atk ?? 0) + (g.hp ?? 0)));

/** Put each Fini's equipped gear onto their battle unit. */
export function applyGear(team: DojoUnit[], equipped: Partial<Record<number, GearId>>): DojoUnit[] {
  return team.map((u) => {
    const g = equipped[u.tokenId] ? GEAR[equipped[u.tokenId]!] : null;
    if (!g) return u;
    const hp = u.hp + (g.hp ?? 0);
    return { ...u, atk: u.atk + (g.atk ?? 0), hp, maxHp: (u.maxHp ?? u.hp) + (g.hp ?? 0), held: g.held ?? u.held };
  });
}
