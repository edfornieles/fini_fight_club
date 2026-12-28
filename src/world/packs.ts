/** Who comes out of a pack. The database draws with the same chances for signed-in players (migration 0044). */
import { firstThirty, ordinary, roster } from "../game/run/roster";
import { rarityForFini, type RarityId } from "../lib/packRarity";

/** Out of 100 cards. A rarity that is all found gives its share to the others. */
export const PACK_ODDS: Record<RarityId, number> = { common: 55, uncommon: 25, rare: 14, ultra: 5, mythic: 1 };
/** The most cards one collection holds. The database has the same limit. */
export const MOST_CARDS = 1000;
/** What a device can collect before its cards are on an account, and so what a new account takes in. The first 30
 *  Finiboos don't count towards `ultra` and `mythic`. The database has the same limits (migration 0044). */
export const START = { cards: 60, stars: 5000, ultra: 10, mythic: 3 };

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

const original = new Set(firstThirty.map((f) => f.tokenId));
/** Cards for a pack opened on the device, within START, so signing in later brings every one of them along. */
export function drawOnDevice(owned: readonly number[], count: number, random: () => number = Math.random): number[] {
  const mine = new Set(owned), out: number[] = [];
  while (out.length < count && mine.size < START.cards) {
    const held = (rarity: RarityId) => roster.filter((f) => mine.has(f.tokenId) && !original.has(f.tokenId) && rarityForFini(f).id === rarity).length;
    const full = new Set((["ultra", "mythic"] as const).filter((r) => held(r) >= START[r]) as RarityId[]);
    const [next] = drawCards(ordinary.filter((f) => !mine.has(f.tokenId) && (original.has(f.tokenId) || !full.has(rarityForFini(f).id))), 1, random);
    if (!next) break;
    mine.add(next.tokenId);
    out.push(next.tokenId);
  }
  return out;
}
