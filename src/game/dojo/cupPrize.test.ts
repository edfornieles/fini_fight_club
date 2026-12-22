import { describe, expect, it } from "vitest";
import { cupPrize } from "./cupPrize";
describe("cup prizes", () => {
  it("pays more for harder cups and never repeats gear", () => {
    const [a, b, c] = (["meadow", "sunset", "moonlit"] as const).map((t) => cupPrize(t, 42));
    expect(a.stars).toBeLessThan(b.stars);
    expect(b.stars).toBeLessThan(c.stars);
    expect(c.gear).toHaveLength(2);
    expect(new Set(c.gear).size).toBe(2);
    expect(cupPrize(undefined, 1).stars).toBe(120);
  });
});
import { baseUnit } from "./index";
import { roster } from "../run/roster";
describe("rarity in battle", () => {
  it("gives rarer Finis the stat bonus printed on their card", () => {
    const pick = (t: number) => roster.find((f) => f.tier === t && f.role === "tank");
    const common = pick(1), ultra = pick(5);
    if (!common || !ultra) return;
    expect(baseUnit(ultra).hp).toBe(baseUnit(common).hp + 2);
    expect(baseUnit(ultra).atk).toBe(baseUnit(common).atk + 1);
  });
});
