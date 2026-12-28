import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { clanColor } from "../../lib/clanColor";
import { GEN_ONE_WORDS } from "../../world/genOneWords";
import { drawCards, drawOnDevice, MOST_CARDS, START } from "../../world/packs";
import { rarityForFini } from "../../lib/packRarity";
import { firstThirty, likeIt, ordinary } from "./roster";

describe("everyone in the packs", () => {
  it("has a number, a name, a line, a colour and pictures of its own", () => {
    expect(new Set(ordinary.map((f) => f.tokenId)).size).toBe(ordinary.length);
    expect(new Set(ordinary.map((f) => f.name)).size).toBe(ordinary.length);
    for (const f of ordinary) {
      const who = `${f.tokenId} ${f.name}`;
      expect(f.tokenId, who).toBeLessThan(10_000);
      expect(f.ability, who).toBeTruthy();
      expect(f.gen, who).toBe(1);
      expect(clanColor(f.clan, "none"), who).not.toBe("none");
      expect(existsSync(`public/cards/${f.tokenId}.webp`), who).toBe(true);
      expect(existsSync(`public/og/${f.tokenId}.jpg`), who).toBe(true);
      if (!firstThirty.includes(f)) expect(GEN_ONE_WORDS[f.tokenId]?.length, who).toBeGreaterThan(9);
    }
    expect(Object.keys(GEN_ONE_WORDS)).toHaveLength(ordinary.length - firstThirty.length);
    expect(ordinary.length).toBeLessThan(MOST_CARDS);
  });
  it("is in the database with the same rarity", () => {
    const sql = readFileSync("supabase/migrations/0044_first_wave.sql", "utf8").match(/\(token, tier\) values([^;]+);/)![1];
    const rows = [...sql.matchAll(/\((\d+),(\d)\)/g)].map((m) => [+m[1], +m[2]]);
    expect(rows.sort((a, b) => a[0] - b[0])).toEqual(ordinary.map((f) => [f.tokenId, f.tier]).sort((a, b) => a[0] - b[0]));
  });
  it("comes along when someone signs in for the first time, with the same limits as the database", () => {
    const sql = readFileSync("supabase/migrations/0044_first_wave.sql", "utf8");
    expect(sql.match(/first_thirty constant int\[\] := '\{([\d,]+)\}'/)![1].split(",").map(Number).sort((a, b) => a - b)).toEqual(firstThirty.map((f) => f.tokenId).sort((a, b) => a - b));
    expect(sql).toContain(`when 5 then ${START.ultra} else ${START.mythic} end`);
    expect(sql).toContain(`order by s.place limit ${START.cards})`);
    expect(sql).toContain(`least(balance,${START.stars})`);
    const count = (cards: number[], rarity: string) => cards.filter((id) => ordinary.some((f) => f.tokenId === id && !firstThirty.includes(f) && rarityForFini(f).id === rarity)).length;
    const fresh = (rarity: string) => ordinary.filter((f) => !firstThirty.includes(f) && rarityForFini(f).id === rarity).map((f) => f.tokenId);
    // One place left for each rare kind, then packs until the device is full.
    for (let i = 0; i < 300; i++) {
      const cards = [...fresh("ultra").slice(0, START.ultra - 1), ...fresh("mythic").slice(0, START.mythic - 1)];
      for (let more = [0]; more.length; cards.push(...more)) { more = drawOnDevice(cards, 3); }
      expect(new Set(cards).size).toBe(START.cards);
      expect(cards).toHaveLength(START.cards);
      expect(count(cards, "ultra")).toBeLessThanOrEqual(START.ultra);
      expect(count(cards, "mythic")).toBeLessThanOrEqual(START.mythic);
    }
  });
  it("can always send someone just as strong", () => {
    for (const f of firstThirty) expect(likeIt(f)).toContain(f);
  });
  it("comes out of packs as often as promised", () => {
    const seen: Record<string, number> = {};
    for (let i = 0; i < 20_000; i++) { const id = rarityForFini(drawCards(ordinary, 1)[0]).id; seen[id] = (seen[id] ?? 0) + 1; }
    expect(seen.common / 200).toBeCloseTo(55, -1);
    expect(seen.mythic / 200).toBeGreaterThan(0.6);
    expect(seen.mythic / 200).toBeLessThan(1.5);
  });
  it("never deals the same one twice, and stops when there is no one left", () => {
    const all = drawCards(firstThirty, 99);
    expect(new Set(all).size).toBe(30);
  });
});
