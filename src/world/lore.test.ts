import { describe, expect, it } from "vitest";
import { firstThirty } from "../game/run/roster";
import type { DiaryEntry } from "../lib/moodSources";
import { battleLore, loreOf, pageAbout, pagesAbout } from "./lore";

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
  it("is kind about losing", () => expect(battleLore(0, 4, "Floss")).not.toMatch(/bad|worst|lose/i));
});
