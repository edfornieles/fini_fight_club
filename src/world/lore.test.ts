import { describe, expect, it } from "vitest";
import { firstThirty } from "../game/run/roster";
import type { DiaryEntry } from "../lib/moodSources";
import { inOrder, loreOf, pageAbout, pagesAbout, retold } from "./lore";

const rain = (day: number): DiaryEntry => ({ when: `Day ${day}`, emoji: "", text: "Raining, high of 9°C", mood: "neutral", weather: "rain" });

describe("the words on a Finiboo's page", () => {
  it("has something of its own to say about every one of them", () => {
    const all = firstThirty.map((f) => loreOf(f.tokenId, f.family, f.name));
    expect(new Set(all).size).toBe(firstThirty.length);
    firstThirty.forEach((f, i) => expect(all[i], f.name).toContain(f.name)); // so it follows a new name
    expect(loreOf(4321, undefined, "Finiboo 4321")).toContain("4321");
  });
  it("writes the same page about the same day, and keeps what really happened", () => {
    expect(pageAbout(1207, rain(1))).toEqual(pageAbout(1207, rain(1)));
    expect(pageAbout(1207, rain(1)).fact).toBe("Raining, high of 9°C");
    expect(pageAbout(1207, { when: "Sat", emoji: "", text: "Beat Leeds 2–1", mood: "happy" }).fact).toBe("Beat Leeds 2–1");
  });
  it("never repeats itself in a wet week", () => {
    const words = pagesAbout(1207, [1, 2, 3, 4, 5, 6, 7].map(rain)).map((p) => p.words);
    expect(words.length).toBeGreaterThan(2);
    expect(new Set(words).size).toBe(words.length);
  });
  it("tells old pages in today's words", () => {
    expect(retold("You gave me a strawberry at the offering tray. Yum!", 0)).toBe("You gave me a strawberry. Gone in four seconds. A personal best.");
    expect(retold("We lost to Player team. It's okay. Next time I'll try even harder.", 0)).toBe("We lost to another player's team. I'd like it written down that I bounced beautifully.");
    expect(retold("We beat Another player's team together. I think I'm getting braver.", 2)).toBe("We beat another player's team today. I did the squeak. It works.");
    expect(retold("We beat Player team together. I think I'm getting braver.", 2)).toBe("We beat another player's team today. I did the squeak. It works.");
    expect(retold("Out of the pack at last. My name is Floss.", 0)).toBe("Out of the pack at last. My name is Floss.");
  });
  it("only claims a win it was on for", () => {
    expect(retold("We beat Player team together. I think I'm getting braver.", 0)).toMatch(/^The team beat another player's team\. I stayed on the bench/);
    expect(retold("We beat Sir Hops today. I did the squeak. It works.", 0)).toMatch(/^The team beat Sir Hops\./);
  });
  it("puts pages in order, newest first, with undated ones as today", () => {
    const at = (when: string, day?: number) => ({ when, words: "", at: day });
    expect(inOrder([at("a", 3), at("b", 1), at("c", 2), at("now")], 9).map((p) => p.when)).toEqual(["now", "a", "c", "b"]);
  });
});
