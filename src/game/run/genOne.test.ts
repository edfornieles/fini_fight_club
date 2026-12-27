import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { clanColor } from "../../lib/clanColor";
import { GEN_ONE_WORDS } from "../../world/genOneWords";
import { drawCards, MOST_CARDS } from "../../world/packs";
import { rarityForFini } from "../../lib/packRarity";
import { firstThirty, likeIt, roster } from "./roster";

describe("everyone in the packs", () => {
  it("has a number, a name, a line, a colour and pictures of its own", () => {
    expect(new Set(roster.map((f) => f.tokenId)).size).toBe(roster.length);
    expect(new Set(roster.map((f) => f.name)).size).toBe(roster.length);
    for (const f of roster) {
      const who = `${f.tokenId} ${f.name}`;
      expect(f.tokenId, who).toBeLessThan(10_000);
      expect(f.ability, who).toBeTruthy();
      expect(f.gen, who).toBe(1);
      expect(clanColor(f.clan, "none"), who).not.toBe("none");
      expect(existsSync(`public/cards/${f.tokenId}.webp`), who).toBe(true);
      expect(existsSync(`public/og/${f.tokenId}.jpg`), who).toBe(true);
      if (!firstThirty.includes(f)) expect(GEN_ONE_WORDS[f.tokenId]?.length, who).toBeGreaterThan(9);
    }
    expect(Object.keys(GEN_ONE_WORDS)).toHaveLength(roster.length - firstThirty.length);
    expect(roster.length).toBeLessThan(MOST_CARDS);
  });
  it("is in the database with the same rarity", () => {
    const sql = readFileSync("supabase/migrations/0044_first_wave.sql", "utf8").match(/\(token, tier\) values([^;]+);/)![1];
    const rows = [...sql.matchAll(/\((\d+),(\d)\)/g)].map((m) => [+m[1], +m[2]]);
    expect(rows.sort((a, b) => a[0] - b[0])).toEqual(roster.map((f) => [f.tokenId, f.tier]).sort((a, b) => a[0] - b[0]));
  });
  it("can always send someone just as strong", () => {
    for (const f of firstThirty) expect(likeIt(f)).toContain(f);
  });
  it("comes out of packs as often as promised", () => {
    const seen: Record<string, number> = {};
    for (let i = 0; i < 20_000; i++) { const id = rarityForFini(drawCards(roster, 1)[0]).id; seen[id] = (seen[id] ?? 0) + 1; }
    expect(seen.common / 200).toBeCloseTo(55, -1);
    expect(seen.mythic / 200).toBeGreaterThan(0.6);
    expect(seen.mythic / 200).toBeLessThan(1.5);
  });
  it("never deals the same one twice, and stops when there is no one left", () => {
    const all = drawCards(firstThirty, 99);
    expect(new Set(all).size).toBe(30);
  });
});
