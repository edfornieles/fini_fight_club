import { expect, it } from "vitest";
import { bubbles, readingTime } from "./bubbles";
import { tune } from "./finiBabble";
import { Loud } from "./talkOver";

let clock = 1;
const looks = (l: Loud, n: number, rms: number, every = 40) => Array.from({ length: n }, () => l.feed(rms, (clock += every))).some(Boolean);

it("hears someone start to talk within a quarter of a second", () => {
  const l = new Loud();
  expect(looks(l, 50, 0.004)).toBe(false);
  expect(looks(l, 6, 0.08)).toBe(true);
});
it("is as quick on a busy page that looks less often", () => {
  const l = new Loud();
  looks(l, 5, 0.004, 200);
  expect(looks(l, 3, 0.08, 120)).toBe(true);
});
it("isn't fooled by a knock, a noisy room or what's left of its own voice", () => {
  const l = new Loud();
  looks(l, 20, 0.004);
  expect(looks(l, 3, 0.3)).toBe(false);
  expect(looks(new Loud(), 100, 0.015)).toBe(false);
});

it("talks for as long as the words take to read, whoever it is", () => {
  const long = "Third at Coral Cove, and I blame the last corner. I went wide to look at a crab. Would you call that losing, or exploring? I have been thinking about that crab ever since, and it hasn't written.";
  for (const id of [1, 7, 1207, 8361]) for (const b of bubbles(long)) {
    const shown = readingTime(b) - 400, said = tune(b, id, "happy", shown).long * 1000;
    expect(said).toBeLessThanOrEqual(shown + 1);
    expect(said).toBeGreaterThan(shown * 0.7);
  }
});
