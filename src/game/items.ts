import type { Fini } from "./types";

/**
 * Items are equippable modifiers that live in the player's inventory.
 * One item can be equipped per Fini (one slot, mirroring the existing
 * battles.pixelsolve.net design).
 *
 * Each item provides flat stat bonuses. Some items can also tag a Fini
 * with a buff that the battle engine reads (extending later).
 */

export type ItemKind = "WEAPON" | "ARMOR" | "TRINKET" | "POTION";

export type Item = {
  id: string;
  name: string;
  description: string;
  kind: ItemKind;
  cost: number;
  bonuses: {
    strength?: number;
    maxHealth?: number;
    speed?: number;
    defense?: number;
    volatilityAffinity?: number;
    cuteness?: number;
  };
  /** Optional flavor tag the battle engine could react to in future. */
  tag?: string;
};

/**
 * Item catalog. Designed so a typical shop unit roll feels meaningful:
 * a +8 attack sword turns a frontline Fini from "okay" into a wrecker,
 * while small trinkets stack across the team.
 */
export const ITEM_CATALOG: Item[] = [
  {
    id: "warriors-sword",
    name: "Warrior's Sword",
    description: "A sharp sword. +8 Attack.",
    kind: "WEAPON",
    cost: 3,
    bonuses: { strength: 8 },
  },
  {
    id: "diamond-vest",
    name: "Diamond Vest",
    description: "Cold hard refusal. +6 Defense, +4 HP.",
    kind: "ARMOR",
    cost: 4,
    bonuses: { defense: 6, maxHealth: 4 },
  },
  {
    id: "throughput-shoes",
    name: "Throughput Shoes",
    description: "Run on TPS. +3 Speed.",
    kind: "TRINKET",
    cost: 2,
    bonuses: { speed: 3 },
  },
  {
    id: "oracle-lens",
    name: "Oracle Lens",
    description: "See the next candle. +2 Defense, +2 Speed.",
    kind: "TRINKET",
    cost: 3,
    bonuses: { defense: 2, speed: 2 },
  },
  {
    id: "meme-cap",
    name: "Meme Cap",
    description: "Higher volatility, weirder hits. +0.4 Volatility Affinity.",
    kind: "TRINKET",
    cost: 2,
    bonuses: { volatilityAffinity: 0.4 },
  },
  {
    id: "liquidity-flask",
    name: "Liquidity Flask",
    description: "Healing potion. +10 Max HP.",
    kind: "POTION",
    cost: 3,
    bonuses: { maxHealth: 10 },
  },
  {
    id: "compound-ring",
    name: "Compound Ring",
    description: "Tiny stacking pressure. +3 Attack.",
    kind: "TRINKET",
    cost: 2,
    bonuses: { strength: 3 },
  },
  {
    id: "burn-talisman",
    name: "Burn Talisman",
    description: "Reduces incoming fees. +4 Defense.",
    kind: "ARMOR",
    cost: 3,
    bonuses: { defense: 4 },
  },
  {
    id: "snowball-charm",
    name: "Snowball Charm",
    description: "Grows on impact. +4 Attack, +1 Speed.",
    kind: "TRINKET",
    cost: 4,
    bonuses: { strength: 4, speed: 1 },
  },
  {
    id: "cute-shield",
    name: "Cute Shield",
    description: "Disarming. +2 Defense, +0.3 Cuteness.",
    kind: "ARMOR",
    cost: 2,
    bonuses: { defense: 2, cuteness: 0.3 },
  },
  // ── Weapons ───────────────────────────────────────────────
  {
    id: "leverage-blade",
    name: "Leverage Blade",
    description: "10x conviction. +12 Attack, -2 Defense.",
    kind: "WEAPON",
    cost: 5,
    bonuses: { strength: 12, defense: -2 },
  },
  {
    id: "flash-loan-fang",
    name: "Flash-Loan Fang",
    description: "Borrow power, strike fast. +6 Attack, +3 Speed.",
    kind: "WEAPON",
    cost: 5,
    bonuses: { strength: 6, speed: 3 },
  },
  {
    id: "hash-hammer",
    name: "Hash Hammer",
    description: "Proof-of-work wallop. +10 Attack, +2 HP.",
    kind: "WEAPON",
    cost: 5,
    bonuses: { strength: 10, maxHealth: 2 },
  },
  {
    id: "validator-pike",
    name: "Validator Pike",
    description: "Slashing for slashers. +7 Attack, +1 Speed.",
    kind: "WEAPON",
    cost: 4,
    bonuses: { strength: 7, speed: 1 },
  },
  // ── Armor ─────────────────────────────────────────────────
  {
    id: "cold-storage-plate",
    name: "Cold Storage Plate",
    description: "Air-gapped and immovable. +9 Defense, +6 HP, -1 Speed.",
    kind: "ARMOR",
    cost: 6,
    bonuses: { defense: 9, maxHealth: 6, speed: -1 },
  },
  {
    id: "multisig-mail",
    name: "Multisig Mail",
    description: "Needs three keys to break. +7 Defense.",
    kind: "ARMOR",
    cost: 4,
    bonuses: { defense: 7 },
  },
  {
    id: "halving-hide",
    name: "Halving Hide",
    description: "Scarcer, tougher. +5 Defense, +8 HP.",
    kind: "ARMOR",
    cost: 5,
    bonuses: { defense: 5, maxHealth: 8 },
  },
  // ── Trinkets ──────────────────────────────────────────────
  {
    id: "gas-optimizer",
    name: "Gas Optimizer",
    description: "Lower overhead, quicker moves. +5 Speed.",
    kind: "TRINKET",
    cost: 4,
    bonuses: { speed: 5 },
  },
  {
    id: "moon-amulet",
    name: "Moon Amulet",
    description: "Wen lambo. +5 Attack, +0.3 Volatility Affinity.",
    kind: "TRINKET",
    cost: 4,
    bonuses: { strength: 5, volatilityAffinity: 0.3 },
  },
  {
    id: "node-pendant",
    name: "Node Pendant",
    description: "Always synced. +3 Defense, +3 Speed.",
    kind: "TRINKET",
    cost: 4,
    bonuses: { defense: 3, speed: 3 },
  },
  {
    id: "rainbow-charm",
    name: "Rainbow Charm",
    description: "Maximum adorability. +0.6 Cuteness, +2 HP.",
    kind: "TRINKET",
    cost: 2,
    bonuses: { cuteness: 0.6, maxHealth: 2 },
  },
  // ── Potions ───────────────────────────────────────────────
  {
    id: "staking-elixir",
    name: "Staking Elixir",
    description: "Slow yield, big pool. +18 Max HP.",
    kind: "POTION",
    cost: 5,
    bonuses: { maxHealth: 18 },
  },
  {
    id: "adrenaline-shot",
    name: "Adrenaline Shot",
    description: "All gas, no brakes. +5 Attack, +4 Speed, -3 HP.",
    kind: "POTION",
    cost: 4,
    bonuses: { strength: 5, speed: 4, maxHealth: -3 },
  },
  {
    id: "balanced-brew",
    name: "Balanced Brew",
    description: "A little of everything. +3 Attack, +3 Defense, +3 HP.",
    kind: "POTION",
    cost: 5,
    bonuses: { strength: 3, defense: 3, maxHealth: 3 },
  },
];

export function pickItemForShop(rng: () => number): Item {
  const i = Math.floor(rng() * ITEM_CATALOG.length);
  return { ...ITEM_CATALOG[Math.min(ITEM_CATALOG.length - 1, i)]! };
}

/**
 * Apply an equipped item's bonuses to a Fini, returning a new Fini
 * with stats modified. The original Fini is never mutated.
 *
 * Called right before a battle starts, on the team snapshot that goes
 * into runBattle().
 */
export function applyItemToFini(fini: Fini, item: Item | null): Fini {
  if (!item) return { ...fini };
  const b = item.bonuses;
  const maxHealth = fini.maxHealth + (b.maxHealth ?? 0);
  return {
    ...fini,
    strength: fini.strength + (b.strength ?? 0),
    maxHealth,
    currentHealth: maxHealth,
    speed: fini.speed + (b.speed ?? 0),
    defense: fini.defense + (b.defense ?? 0),
    volatilityAffinity: fini.volatilityAffinity + (b.volatilityAffinity ?? 0),
    cuteness: fini.cuteness + (b.cuteness ?? 0),
  };
}

export function describeItemDelta(item: Item): string[] {
  const out: string[] = [];
  const b = item.bonuses;
  if (b.strength) out.push(`+${b.strength} ATK`);
  if (b.maxHealth) out.push(`+${b.maxHealth} HP`);
  if (b.speed) out.push(`+${b.speed} SPD`);
  if (b.defense) out.push(`+${b.defense} DEF`);
  if (b.volatilityAffinity) out.push(`+${b.volatilityAffinity} VOL`);
  if (b.cuteness) out.push(`+${b.cuteness} CUTE`);
  return out;
}
