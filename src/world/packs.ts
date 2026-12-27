/** Who comes out of a pack. The database draws with the same chances for signed-in players (migration 0044). */
import { rarityForFini, type RarityId } from "../lib/packRarity";

/** Out of 100 cards. A rarity that is all found gives its share to the others. */
export const PACK_ODDS: Record<RarityId, number> = { common: 55, uncommon: 25, rare: 14, ultra: 5, mythic: 1 };
/** The most cards one collection holds. The database has the same limit. */
export const MOST_CARDS = 1000;

/** Picks how rare first and who second, so a big crowd of commons doesn't make the rest any harder to find. */
export function drawCards<T extends { tokenId: number; tier: number }>(from: readonly T[], count: number, random: () => number = Math.random): T[] {
  const left = new Map<RarityId, T[]>();
  for (const f of from) {
    const r = rarityForFini(f).id;
    if (!left.has(r)) left.set(r, []);
    left.get(r)!.push(f);
  }
  const out: T[] = [];
  while (out.length < count && left.size) {
    const kinds = [...left.keys()];
    let at = random() * kinds.reduce((n, r) => n + PACK_ODDS[r], 0);
    const kind = kinds.find((r) => (at -= PACK_ODDS[r]) < 0) ?? kinds[kinds.length - 1], pool = left.get(kind)!;
    out.push(...pool.splice(Math.floor(random() * pool.length), 1));
    if (!pool.length) left.delete(kind);
  }
  return out;
}
