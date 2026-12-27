import { describe, expect, it } from "vitest";
import { addBattle, BATTLE_CAP, freshLeague, rollover, standings, weekOf, GROUP } from "./league";

const MON = new Date(2026, 11, 21, 10).getTime();
const NEXT = new Date(2026, 11, 28, 10).getTime();

describe("leagues", () => {
  it("starts the week on Monday", () => {
    expect(weekOf(new Date(2026, 11, 27, 23).getTime())).toBe("2026-12-21");
    expect(weekOf(NEXT)).toBe("2026-12-28");
  });
  it("scores harder cups higher and stops at the weekly cap", () => {
    let s = freshLeague(MON);
    s = addBattle(s, "you", "meadow", false, MON);
    expect(s.points).toBe(2);
    s = addBattle(s, "you", "moonlit", true, MON);
    expect(s.points).toBe(2 + 6 + 9);
    for (let i = 0; i < BATTLE_CAP + 5; i++) s = addBattle(s, "you", "meadow", false, MON);
    expect(s.battles).toBe(BATTLE_CAP);
  });
  it("never scores a three-battle cup higher than the server allows", () => {
    let s = freshLeague(MON);
    for (let i = 1; i <= 9; i++) {
      s = addBattle(s, "you", "moonlit", i % 3 === 0, MON);
      // The check in dojo_league_sync (migration 0031).
      expect(s.points).toBeLessThanOrEqual(i * 9 + Math.floor(i / 5) * 15);
    }
  });
  it("keeps everyone in Acorn while it is the only league", () => {
    const s = { ...freshLeague(MON), battles: 5 };
    expect(rollover(s, NEXT, () => 1).rung).toBe(0);
    expect(rollover(s, NEXT, () => GROUP).rung).toBe(0);
    expect(rollover(s, NEXT, () => 2).ribbons).toHaveLength(1);
  });
  it("puts you in a group of 16 that is the same on every visit", () => {
    const s = freshLeague(MON);
    const a = standings(s, [1, 2, 3], { name: "You", finis: [1, 2, 3] }, MON);
    expect(a).toHaveLength(GROUP);
    expect(a.filter((r) => r.you)).toHaveLength(1);
    expect(standings(s, [1, 2, 3], { name: "You", finis: [1, 2, 3] }, MON)).toEqual(a);
  });
});

import { heldCup } from "./league";
describe("league cups", () => {
  it("lets the group winner hold the cup for the next week only", () => {
    const s = { ...freshLeague(MON), battles: 3 };
    const next = rollover(s, NEXT, () => 1);
    expect(heldCup(next, NEXT)).toBe(0);
    expect(heldCup(next, NEXT + 7 * 864e5)).toBeNull();
    expect(heldCup(rollover(s, NEXT, () => 2), NEXT)).toBeNull();
  });
});

import { openPack, packsFor } from "./league";
describe("acorn packs", () => {
  it("rewards the top five and everyone who played ten battles", () => {
    expect(packsFor(1, 3)).toBe(3);
    expect(packsFor(2, 12)).toBe(3);
    expect(packsFor(5, 0)).toBe(1);
    expect(packsFor(9, 10)).toBe(1);
    expect(packsFor(9, 4)).toBe(0);
  });
  it("hands out packs when a season ends", () => {
    const s = { ...freshLeague(MON), battles: 12 };
    expect(rollover(s, NEXT, () => 1).packs).toBe(4);
  });
  it("always has three cards and at most one souvenir", () => {
    const unowned = [{ id: "tv", label: "Cozy TV", emoji: "📺" }];
    let rare = 0;
    for (let seed = 1; seed < 600; seed++) {
      const cards = openPack(seed, [1, 2, 3], unowned);
      expect(cards).toHaveLength(3);
      const n = cards.filter((c) => c.kind === "souvenir").length;
      expect(n).toBeLessThanOrEqual(1);
      rare += n;
    }
    expect(rare / 600).toBeGreaterThan(0.1);
    expect(rare / 600).toBeLessThan(0.3);
    expect(openPack(5, [1, 2, 3], []).some((c) => c.kind === "souvenir")).toBe(false);
  });
});
