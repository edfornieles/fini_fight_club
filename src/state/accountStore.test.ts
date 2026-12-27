import { describe, expect, it } from "vitest";
import { roster } from "../game/run/roster";
import { dealHand } from "./accountStore";

describe("dealHand", () => {
  it("deals ten different Finiboos with at least two of each role", () => {
    for (let i = 0; i < 200; i++) {
      const hand = dealHand();
      expect(new Set(hand).size).toBe(10);
      const roles = hand.map((id) => roster.find((f) => f.tokenId === id)!.role);
      for (const role of ["tank", "striker", "healer"])
        expect(roles.filter((r) => r === role).length).toBeGreaterThanOrEqual(2);
    }
  });
});
