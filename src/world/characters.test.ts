import { describe, expect, it } from "vitest";
import { roster } from "../game/run/roster";
import { bubbles } from "../lib/bubbles";
import { mayKeep, readAnswer } from "../../api/_lib/keep.js";
// @ts-expect-error plain JavaScript, as the server runs it
import { systemPrompt } from "../../api/_lib/prompt.js";
import { moodFor } from "../game/budMood";
import { toAsk, write, type Book } from "../game/notes";
import { characterOf, characterWords, openingLine } from "./characters";
import { VOICES } from "./voices";

const of = (f: (typeof roster)[number]) => characterOf(f.tokenId, f.family, f.clan);

describe("a real character for each one", () => {
  it("is never the same twice, in all of Gen 1", () => {
    expect(new Set(roster.map((f) => JSON.stringify(of(f)))).size).toBe(roster.length);
  });
  it("uses every way of talking, none for more than one in ten", () => {
    const n = new Map<string, number>();
    for (const f of roster) n.set(of(f).voice, (n.get(of(f).voice) ?? 0) + 1);
    expect(n.size).toBe(Object.keys(VOICES).length);
    expect(Math.max(...n.values())).toBeLessThan(roster.length / 10);
  });
  it("opens with seven different short lines before it repeats one", () => {
    for (const f of roster) {
      const lines = Array.from({ length: 7 }, (_, i) => openingLine(f.tokenId, f.family, f.clan, i));
      expect(new Set(lines).size, f.name).toBe(7);
      expect(openingLine(f.tokenId, f.family, f.clan, 7)).toBe(lines[0]);
      for (const l of lines) { expect(l.length, l).toBeLessThan(100); expect(bubbles(l).length, l).toBeLessThan(4); }
    }
  });
  it("reaches the chat, after the limits", () => {
    const f = roster[0], c = characterWords(f.tokenId, f.family, f.clan), p = systemPrompt({ name: f.name, ...c });
    for (const w of [c.talks, c.love, c.grudge, c.want, c.cares, ...c.shows]) expect(p).toContain(w);
    expect(p.indexOf(c.talks)).toBeGreaterThan(p.indexOf("LIMITS"));
    expect(systemPrompt({ name: "Pip" })).not.toContain("NOBODY ELSE DOES"); // an older page doesn't send one
  });
});

describe("a mood that comes from what happened", () => {
  const calm = { tokenId: 1, energy: 5, daysAway: 0 };
  it("carries a lost race, a lost battle, days apart and the sky", () => {
    expect(moodFor({ ...calm, race: { place: 5, course: "Coral Cove" } })).toMatchObject({ low: true, why: expect.stringContaining("last on Coral Cove") });
    expect(moodFor({ ...calm, lostLast: "Malice", sky: "rain" }).why).toContain("Malice");
    expect(moodFor({ ...calm, daysAway: 5 })).toMatchObject({ low: false, mood: expect.stringContaining("huffy") });
    expect(moodFor({ ...calm, sky: "heavy-snow" }).why).toContain("snowing");
    expect(moodFor({ ...calm, daysAway: null }).mood).not.toContain("huffy");
  });
});

describe("bringing back what you told it", () => {
  const DAY = 864e5, t = Date.parse("2026-12-28T12:00:00Z");
  const told = (kind: string, text: string, ask: string | null) => readAnswer(JSON.stringify({ reply: "Ha.", notes: [{ kind, text, day: null, ask }] }), "2026-12-28")!.notes;
  it("opens with it some days later, once it has settled", () => {
    const b: Book = write({ notes: [] }, told("lately", "Building a guitar", "Has the guitar got strings yet?"), [], t);
    expect(toAsk(b, t + DAY)).toBeUndefined();
    expect(toAsk(b, t + 2 * DAY)?.ask).toBe("Has the guitar got strings yet?");
    const c = write({ notes: [] }, told("stays", "Hates olives", "I met an olive. I told it about you."), [], t);
    expect(toAsk(c, t + 3 * DAY)).toBeUndefined();
    expect(toAsk(c, t + 7 * DAY)?.ask).toContain("olive");
  });
  it("never opens with something it may not keep", () => {
    expect(told("lately", "Building a guitar", "How was the hospital?")).toEqual([{ do: "keep", kind: "now", text: "Building a guitar" }]);
    expect(mayKeep("Has a running joke with you about a duck called Gerald")).toBe(true);
  });
});
