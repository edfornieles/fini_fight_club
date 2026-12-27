import { describe, expect, it } from "vitest";
import { bubbles } from "./bubbles";

describe("a reply in bubbles", () => {
  it("keeps short talk in one bubble", () => {
    expect(bubbles("I found you a treat. Berry. It's in the cupboard.")).toEqual(["I found you a treat. Berry. It's in the cupboard."]);
    expect(bubbles("")).toEqual([]);
  });
  it("breaks a long reply between sentences", () => {
    expect(bubbles("Don't remind me about it. We drew 1–1 with RB Leipzig on the 18th, and I'm still not sure I got over it. Next up is Nottingham Forest on the 27th.")).toEqual([
      "Don't remind me about it.",
      "We drew 1–1 with RB Leipzig on the 18th, and I'm still not sure I got over it.",
      "Next up is Nottingham Forest on the 27th.",
    ]);
  });
  it("doesn't take St. or 3.5 for the end of a sentence", () => {
    expect(bubbles("We play St. Pauli on Saturday and the odds of me sleeping before then are about 3.5 per cent. Bring snacks.")[0]).toContain("St. Pauli");
  });
  it("breaks an endless sentence, losing nothing", () => {
    const long = "I went to the window, and then to the other window, and then I sat down and thought about windows for what felt like most of a week without once getting bored";
    const all = bubbles(long);
    expect(all.length).toBeGreaterThan(1);
    expect(all.every((b) => b.length <= 84)).toBe(true);
    expect(all.join(" ")).toBe(long);
  });
});
