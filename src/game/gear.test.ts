import { expect, it } from "vitest";
import { GEAR_LIST, applyGear } from "./gear";
import type { DojoUnit } from "./dojo/types";

const unit = (tokenId: number): DojoUnit =>
  ({ tokenId, name: "x", family: "DOGE", clan: "c", role: "tank", atk: 3, hp: 7, move: "shell_up", held: null, sparks: 0 }) as unknown as DojoUnit;

it("adds stats and held items only to Finiboos wearing gear", () => {
  const [a, b, c] = applyGear([unit(1), unit(2), unit(3)], { 1: "starboots", 2: "acornhelm" });
  expect([a.atk, a.hp, a.maxHp]).toEqual([4, 8, 8]);
  expect(b.held).toBe("acorn");
  expect(c).toEqual(unit(3));
});

it("gives every piece a few words and one effect for races, and words for battles", () => {
  for (const { race, battle } of GEAR_LIST) {
    expect(race.words.length).toBeLessThan(32);
    expect(battle.words).toBeTruthy();
    expect(Object.keys(race)).toHaveLength(2);
  }
});
