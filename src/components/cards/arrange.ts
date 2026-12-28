/** Puts a collection in order and into groups, the way someone would fill a binder. */
import type { Fini } from "../../game/run/roster";
import { clanColor } from "../../lib/clanColor";
import { CUTE_FAMILY } from "../../lib/familyTheme";
import { ELEMENTS, FAMILY_ELEMENT, type Element } from "../../world/cards";

export type Slot = { fini: Fini; have: boolean; level?: number; /** Marked as one of their three, or their favourite. */ mark?: string };
export type Sort = "family" | "clan" | "rarity" | "level" | "number" | "generation";
export type Group = { name: string; color: string; element?: Element; /** Where it starts. */ at: number; have: number; count: number };
const ROW = 3, PAGE = 9;
const ELEMENT_ORDER = Object.keys(ELEMENTS) as Element[];
const groupOf = (f: Fini, sort: "family" | "clan") => (sort === "family" ? CUTE_FAMILY[f.family].name : f.clan);
const family = (f: Fini) => ELEMENT_ORDER.indexOf(FAMILY_ELEMENT[f.family]);

/** How many there are to find in each family or clan, and how many of those are found. */
export function tally(all: Fini[], has: (f: Fini) => boolean, sort: Sort): Map<string, { have: number; of: number }> {
  const sums = new Map<string, { have: number; of: number }>();
  if (sort !== "family" && sort !== "clan") return sums;
  for (const f of all) {
    const name = groupOf(f, sort), sum = sums.get(name) ?? { have: 0, of: 0 };
    sums.set(name, { have: sum.have + (has(f) ? 1 : 0), of: sum.of + 1 });
  }
  return sums;
}

/** `pockets` has a gap wherever a group leaves the rest of its row or page empty. */
export function arrange(cards: Slot[], sort: Sort): { pockets: (Slot | undefined)[]; groups: Group[] } {
  const number = (a: Slot, b: Slot) => a.fini.tokenId - b.fini.tokenId, clan = (a: Slot, b: Slot) => a.fini.clan.localeCompare(b.fini.clan);
  // Whoever is found stands at the front of their family, and the gaps come after.
  const found = (a: Slot, b: Slot) => Number(b.have) - Number(a.have);
  const by: Record<Sort, (a: Slot, b: Slot) => number> = {
    family: (a, b) => family(a.fini) - family(b.fini) || found(a, b) || clan(a, b),
    clan: (a, b) => clan(a, b) || found(a, b),
    rarity: (a, b) => b.fini.tier - a.fini.tier,
    level: (a, b) => (b.level ?? 0) - (a.level ?? 0),
    number,
    generation: (a, b) => a.fini.gen - b.fini.gen,
  };
  const sorted = [...cards].sort((a, b) => by[sort](a, b) || number(a, b));
  if (sort !== "family" && sort !== "clan") return { pockets: sorted, groups: [] };

  const sets = new Map<string, Slot[]>();
  for (const s of sorted) {
    const name = groupOf(s.fini, sort);
    if (!sets.has(name)) sets.set(name, []);
    sets.get(name)!.push(s);
  }
  // A big group starts a new page and a smaller one a new row. Ones and twos follow on, or the binder would be mostly holes.
  const usual = sorted.length / Math.max(1, sets.size), step = usual >= PAGE ? PAGE : usual >= ROW ? ROW : 1;
  const pockets: (Slot | undefined)[] = [], groups: Group[] = [];
  for (const [name, set] of sets) {
    while (pockets.length % step) pockets.push(undefined);
    const f = set[0].fini, element = sort === "family" ? FAMILY_ELEMENT[f.family] : undefined;
    groups.push({ name, element, color: element ? ELEMENTS[element].color : clanColor(f.clan), at: pockets.length, have: set.filter((s) => s.have).length, count: set.length });
    pockets.push(...set);
  }
  return { pockets, groups };
}
