import { describe, expect, it } from "vitest";
import { roster } from "../game/run/roster";
import { packLuckSummary, rarityForFini, rarityForTier } from "./packRarity";

describe("packRarity", () => {
  it("maps every tier cleanly and covers the full roster", () => {
    expect(rarityForTier(1).id).toBe("common");
    expect(rarityForTier(3).id).toBe("uncommon");
    expect(rarityForTier(4).id).toBe("rare");
    expect(rarityForTier(5).id).toBe("ultra");
    expect(rarityForTier(6).id).toBe("mythic");
    for (const f of roster) {
      expect(rarityForFini(f).stars).toBeGreaterThanOrEqual(1);
    }
  });

  it("celebrates rare, ultra, and mythic pulls in the summary copy", () => {
    expect(packLuckSummary([{ tier: 1 }, { tier: 2 }])).toContain("cozy squad");
    expect(packLuckSummary([{ tier: 4 }, { tier: 1 }])).toContain("Rare");
    expect(packLuckSummary([{ tier: 5 }, { tier: 4 }])).toContain("Ultra Rare");
    expect(packLuckSummary([{ tier: 6 }, { tier: 5 }])).toContain("Mythic");
  });
});
