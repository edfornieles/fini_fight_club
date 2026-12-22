/** What winning a whole cup pays out: a pile of ⭐ Stars, a hamper of snacks and
 *  new gear. Harder cups pay more. Battle stars are paid on top of this. */
import type { SnackKind } from "../energy";
import { GEAR_LIST, type GearId } from "../gear";
import type { Tier } from "./ladder";

export type CupPrize = { stars: number; snacks: SnackKind[]; gear: GearId[] };

const TABLE: Record<Tier, { stars: number; snacks: SnackKind[]; gear: number }> = {
  meadow: { stars: 120, snacks: ["honeycake", "cookie", "cookie", "strawberry"], gear: 1 },
  sunset: { stars: 200, snacks: ["jelly", "honeycake", "cookie", "picnic"], gear: 1 },
  moonlit: { stars: 320, snacks: ["jelly", "jelly", "honeycake", "picnic", "cookie"], gear: 2 },
};

export function cupPrize(tier: Tier | undefined, seed: number): CupPrize {
  const t = TABLE[tier ?? "meadow"] ?? TABLE.meadow;
  let s = seed >>> 0 || 1;
  const pool = GEAR_LIST.map((g) => g.id);
  const gear: GearId[] = [];
  for (let i = 0; i < t.gear && pool.length; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    gear.push(pool.splice(s % pool.length, 1)[0]);
  }
  return { stars: t.stars, snacks: [...t.snacks], gear };
}
