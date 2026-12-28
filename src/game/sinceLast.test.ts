import { describe, expect, it } from "vitest";
import { allQuestions, questionFor } from "../world/questions";
import { isNewDay, sinceLast, type Since } from "./sinceLast";

const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).getTime(); // 28 Dec 2026 is a Monday
const base: Since = { tokenId: 7, now: at(24), lastSeen: at(23), told: 0, battles: [], races: [] };
const won = { at: at(23, 13), outcome: "you" as const, rival: "Mossbeard", ids: [7, 8, 9] };

describe("news since last time", () => {
  it("only comes on a new day, even one that is an hour old", () => {
    expect(isNewDay(null, at(24))).toBe(false);
    expect(isNewDay(at(24, 1), at(24, 23))).toBe(false);
    expect(isNewDay(at(23, 23), at(24, 0))).toBe(true);
    expect(sinceLast({ ...base, lastSeen: at(24, 8), battles: [won] })).toBeNull();
  });
  it("says nothing when nothing happened", () => expect(sinceLast(base)).toBeNull());
  it("talks about a battle it was in, once", () => {
    expect(sinceLast({ ...base, battles: [won] })).toContain("beat Mossbeard");
    expect(sinceLast({ ...base, battles: [won], told: at(23, 14) })).toBeNull();
    expect(sinceLast({ ...base, battles: [{ ...won, ids: [1, 2, 3] }] })).toBeNull();
    expect(sinceLast({ ...base, battles: [{ ...won, rival: "Player team" }] })).toContain("that other team");
  });
  it("talks about whichever came last, the race or the battle", () => {
    const race = { at: at(23, 15), fini: 7, track: "cove", place: 3 };
    expect(sinceLast({ ...base, battles: [won], races: [race] })).toContain("third at Coral Cove");
    expect(sinceLast({ ...base, battles: [{ ...won, at: at(23, 16) }], races: [race] })).toContain("Mossbeard");
  });
  it("tells yesterday in its town, never a match still to come or a day it already told", () => {
    const page = { when: "Wed 23 Dec", at: at(23, 0), words: "Every worm came up to say hello.", fact: "Rain, high of 8°C" };
    expect(sinceLast({ ...base, pages: [{ ...page, at: at(24, 0) }, page] })).toBe("Yesterday: Rain, high of 8°C. Every worm came up to say hello.");
    expect(sinceLast({ ...base, pages: [{ ...page, fact: "Next up: vs Leeds, Wed" }] })).toBeNull();
    expect(sinceLast({ ...base, pages: [{ ...page, at: at(20, 0) }] })).toBeNull();
  });
  it("counts the days, and mentions a new puzzle after a Monday", () => {
    expect(sinceLast({ ...base, now: at(27) })).toBe("4 days. I counted.");
    expect(sinceLast({ ...base, now: at(29), lastSeen: at(27) })).toContain("weekly puzzle");
    expect(sinceLast({ ...base, now: at(30), lastSeen: at(29) })).toBeNull();
  });
});

describe("the question of the day", () => {
  it("is the same all day and different tomorrow", () => {
    const noon = Date.UTC(2026, 11, 28, 12);
    expect(questionFor(noon)).toBe(questionFor(noon + 36e5 * 11));
    expect(questionFor(noon)).not.toBe(questionFor(noon + 864e5));
  });
  it("fits in one bubble, and never repeats", () => {
    expect(new Set(allQuestions).size).toBe(allQuestions.length);
    for (const q of allQuestions) expect(q.length).toBeLessThanOrEqual(84);
  });
});
