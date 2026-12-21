import { type Fini } from "./types";
import { type Item, pickItemForShop, ITEM_CATALOG } from "./items";
import type { RNG } from "./rng";
import { SHOP_ITEM_SLOTS, SHOP_UNIT_SLOTS, UNIT_COST, ITEM_COST_SCALE } from "./runConstants";
import { rollGameFini } from "./gameFinis";

/**
 * Shop state — what the player sees in the shop phase. Locking the
 * shop preserves the units/items into the next phase.
 */

export type ShopState = {
  units: Fini[];
  items: Item[];
  locked: boolean;
};

/**
 * Roll one shop unit. Units are full off-chain GAME-FINIS — same families,
 * clans, frequencies and (rarely) special/mythical perks as everything else —
 * so a draft actually has synergies and standout pulls. A per-stage tier bump
 * preserves the difficulty curve (later stages offer beefier units).
 */
function rollShopFini(rng: RNG, stage: number, idx: number): Fini {
  // Derive a deterministic-per-slot seed from the shop RNG.
  const seed = Math.floor(rng.next() * 2_000_000_000) ^ (stage * 7919 + idx * 31);
  const base = rollGameFini(seed >>> 0).fini;

  const tier = 1 + Math.floor((stage - 1) / 2);
  const maxHealth = base.maxHealth + tier * 2;
  return {
    ...base,
    // Fresh per-roll id so identical pulls don't collide in the shop grid.
    id: `shop-${stage}-${idx}-${Math.floor(rng.next() * 1e9)}`,
    strength: base.strength + tier,
    maxHealth,
    currentHealth: maxHealth,
    speed: base.speed + tier,
    defense: base.defense + tier,
  };
}

export function rollShop(args: { rng: RNG; stage: number }): ShopState {
  const units: Fini[] = [];
  for (let i = 0; i < SHOP_UNIT_SLOTS; i++) {
    units.push(rollShopFini(args.rng, args.stage, i));
  }
  const items: Item[] = [];
  for (let i = 0; i < SHOP_ITEM_SLOTS; i++) {
    items.push(pickItemForShop(() => args.rng.next()));
  }
  return { units, items, locked: false };
}

export function unitCost(): number {
  return UNIT_COST;
}

export function itemCost(item: Item): number {
  // Item prices are authored at the legacy gold scale; lift to CUTE$.
  return item.cost * ITEM_COST_SCALE;
}

export function canAfford(gold: number, cost: number): boolean {
  return gold >= cost;
}

export const SHOP_DEBUG_ITEMS = ITEM_CATALOG;
