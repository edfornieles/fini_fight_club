import { describe, expect, it } from "vitest";
import clans from "../../public/data/taxonomy.json";
import { baseUnit } from "../game/dojo";
import { FAMILIES, familyMultiplier } from "../game/dojo/matchups";
import { roster } from "../game/run/roster";
import { rarityForFini } from "../lib/packRarity";
import { ELEMENTS, elementsOf, FAMILY_ELEMENT, FULL, matchup, rate, statsOf, STATS, wordsAbout, type Element, type Family } from "./cards";

const all = roster.map((f) => ({ f, s: statsOf(f, rarityForFini(f).id) }));

describe("cards", () => {
  it("shows the same health and strength that Fight Club already uses, times ten", () => {
    for (const { f, s } of all) {
      const u = baseUnit(f);
      expect([f.name, Math.floor(s.health / 10), Math.floor(s.strength / 10)]).toEqual([f.name, u.hp, u.atk]);
    }
  });
  it("has the same families beating each other as Fight Club", () => {
    for (const a of FAMILIES) for (const b of FAMILIES) {
      const edge = matchup([FAMILY_ELEMENT[a]], [FAMILY_ELEMENT[b]]), hit = familyMultiplier(a, b);
      expect([a, b, Math.sign(edge)]).toEqual([a, b, hit > 1 ? 1 : hit < 1 ? -1 : 0]);
    }
  });
  it("never has two elements that beat each other", () => {
    for (const a of Object.keys(ELEMENTS) as Element[]) for (const b of ELEMENTS[a].beats) expect(ELEMENTS[b].beats).not.toContain(a);
  });
  it("covers every clan there is, and nobody of the same rarity gets more points", () => {
    for (const [family, { clans: names }] of Object.entries(clans.families)) for (const clan of Object.keys(names)) {
      const one = { tokenId: 4321, family: family as Family, clan };
      expect(elementsOf(one)[0]).toBe(FAMILY_ELEMENT[one.family]);
      const s = statsOf(one, "common"), sum = STATS.reduce((n, k) => n + s[k], 0);
      expect(sum).toBeGreaterThanOrEqual(230);
      expect(sum).toBeLessThanOrEqual(260);
      for (const k of STATS) { expect(s[k]).toBeGreaterThan(0); expect(s[k]).toBeLessThanOrEqual(FULL[k]); }
    }
  });
  it("lets a new game ask for whatever it needs", () => {
    const race = (n: number) => rate(all.find((x) => x.f.tokenId === n)!.s, { speed: 3, luck: 1 });
    for (const { s } of all) { const r = rate(s, { speed: 3, luck: 1 }); expect(r).toBeGreaterThan(0); expect(r).toBeLessThanOrEqual(1); }
    expect(race(1145)).toBeGreaterThan(race(1207)); // Zip outruns Floss
  });
  it("has something of its own to say about everyone in a pack", () => expect(new Set(roster.map(wordsAbout)).size).toBe(roster.length));
});
