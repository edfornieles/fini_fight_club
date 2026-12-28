import { describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript
import { nameOf } from "../../../api/_lib/share.js";
// @ts-expect-error plain JavaScript
import { systemPrompt } from "../../../api/bud-chat.js";
import { wordsAbout } from "../../world/cards";
import { hopeOf, mindOf, viewOf } from "../../world/minds";
import { newSpecials } from "./newSpecials";
import { existsSync } from "node:fs";
import { likeIt, ordinary } from "./roster";

describe("new specials", () => {
  it("have numbers and names nobody else has, and a picture, and never turn up in an ordinary pack or a rival team", () => {
    for (const f of newSpecials) {
      expect(f.tokenId).toBeGreaterThan(9_999);
      expect(existsSync(`public/characters/${f.tokenId}.glb`) && existsSync(`public/cards/${f.tokenId}.webp`) && existsSync(`public/og/${f.tokenId}.jpg`)).toBe(true);
      expect(nameOf(f.tokenId)).toBe(f.name);
      expect(likeIt(f)).not.toContain(f);
      expect(ordinary.some((x) => x.tokenId === f.tokenId || x.name === f.name)).toBe(false);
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
    const view = viewOf(11818)!, marx = systemPrompt({ name: "Marxboo", view }), other = systemPrompt({ name: "Wags" });
    expect(marx).toContain(view);
    expect(marx).not.toContain("Don't steer small talk back");
    expect(other).toContain("Don't steer small talk back");
    expect(marx.lastIndexOf("LIMITS")).toBeGreaterThan(marx.indexOf(view));
  });
});
