import { describe, expect, it } from "vitest";
import { BEATS, FAMILIES, familyMultiplier, STRONG, WEAK } from "./matchups";

describe("who beats who", () => {
  it("is fair: every family beats two others and loses to two others", () => {
    for (const f of FAMILIES) {
      const count = (m: number) => FAMILIES.filter((o) => familyMultiplier(f, o) === m).length;
      expect([f, count(STRONG), count(WEAK)]).toEqual([f, 2, 2]);
      expect(familyMultiplier(f, f)).toBe(1);
    }
  });

  it("never lets two families both be strong against each other", () => {
    for (const f of FAMILIES) for (const { family } of BEATS[f]) {
      expect(BEATS[family].some((x) => x.family === f)).toBe(false);
      expect(familyMultiplier(family, f)).toBe(WEAK);
    }
  });
});
