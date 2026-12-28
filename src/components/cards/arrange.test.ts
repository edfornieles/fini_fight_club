import { describe, expect, it } from "vitest";
import { firstThirty, roster, type Fini } from "../../game/run/roster";
import { arrange, tally, type Slot } from "./arrange";

const all: Slot[] = firstThirty.map((fini) => ({ fini, have: true }));
/** A made-up big collection: everyone, `times` over, each with a number of its own. */
const many = (times: number): Slot[] => Array.from({ length: times }, (_, n) => firstThirty.map((f) => ({ have: true, fini: { ...f, tokenId: f.tokenId + n * 10000 } as Fini }))).flat();

describe("arranging a binder", () => {
  it("gives each family a row of its own when there are three of each", () => {
    const { pockets, groups } = arrange(all, "family");
    expect(groups).toHaveLength(10);
    for (const g of groups) expect(new Set(pockets.slice(g.at, g.at + 3).map((s) => s!.fini.family)).size).toBe(1);
  });

  it("starts each family on a new page once there are many, and loses nobody", () => {
    const cards = many(7), { pockets, groups } = arrange(cards, "family");
    expect(groups.every((g) => g.at % 9 === 0)).toBe(true);
    expect(pockets.filter(Boolean)).toHaveLength(cards.length);
  });

  it("keeps a clan together, in order of name, without holes while clans are small", () => {
    const { pockets, groups } = arrange(many(2), "clan");
    expect(groups.map((g) => g.name)).toEqual([...new Set(firstThirty.map((f) => f.clan))].sort((a, b) => a.localeCompare(b)));
    expect(pockets.every(Boolean)).toBe(true);
    for (const g of groups) expect(pockets.slice(g.at, g.at + g.count).every((s) => s!.fini.clan === g.name)).toBe(true);
  });
});

describe("what is still to find", () => {
  const found = new Set(roster.filter((_, i) => i % 7 === 3).map((f) => f.tokenId)), has = (f: Fini) => found.has(f.tokenId);

  it("counts every family and clan against the whole roster", () => {
    for (const sort of ["family", "clan"] as const) {
      const sums = [...tally(roster, has, sort).values()];
      expect(sums.reduce((n, s) => n + s.of, 0)).toBe(roster.length);
      expect(sums.reduce((n, s) => n + s.have, 0)).toBe(found.size);
    }
  });

  it("puts the found ones at the front of their family or clan", () => {
    for (const sort of ["family", "clan"] as const) {
      const { pockets, groups } = arrange(roster.map((fini) => ({ fini, have: has(fini) })), sort);
      for (const g of groups) expect(pockets.slice(g.at, g.at + g.count).map((s) => s!.have)).toEqual(Array.from({ length: g.count }, (_, i) => i < g.have));
    }
  });
});
