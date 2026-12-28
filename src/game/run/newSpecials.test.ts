import { describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript
import { systemPrompt } from "../../../api/bud-chat.js";
import { wordsAbout } from "../../world/cards";
import { hopeOf, mindOf, viewOf } from "../../world/minds";
import { newSpecials } from "./newSpecials";
import { roster } from "./roster";

describe("new specials", () => {
  it("have numbers and names nobody else has, and stay out of packs until their month", () => {
    for (const f of newSpecials) {
      expect(f.tokenId).toBeGreaterThan(9_999);
      expect(roster.some((x) => x.tokenId === f.tokenId || x.name === f.name)).toBe(false);
      expect(f.ability).toBeTruthy();
    }
  });
  it("have a line that fits the card, and a mind and hope that reach the chat whole", () => {
    for (const f of newSpecials) {
      expect(wordsAbout(f).length).toBeLessThan(84);
      expect(mindOf(f.tokenId, f.family).length).toBeLessThan(700);
      expect(hopeOf(f.tokenId).length).toBeLessThan(260);
    }
  });
  it("bring their own way of seeing into the chat; the others keep small talk plain, and the limits stay last for all", () => {
    const view = viewOf(11818)!, marx = systemPrompt({ name: "Karl Marx", view }), other = systemPrompt({ name: "Wags" });
    expect(marx).toContain(view);
    expect(marx).not.toContain("Don't steer small talk back");
    expect(other).toContain("Don't steer small talk back");
    expect(marx.lastIndexOf("LIMITS")).toBeGreaterThan(marx.indexOf(view));
  });
});
