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
