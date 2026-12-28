import { expect, it } from "vitest";
import { ghostAt, racePay, settle } from "./career";
import { island, obstacleLane } from "./course";
import { newRace, step } from "./race";

function result(place: number, elapsed = 60, cup = 0) {
  const r = newRace(123, cup);
  r.cars[0].finishTime = elapsed;
  return { ...r, finished: true, place, elapsed };
}
it("pays each place, with the first podium and first win bonuses once per player and cup", () => {
  expect(() => settle(null, newRace(), [], 0)).toThrow();
  for (const [i, pay] of [150, 100, 70, 45, 30].entries()) {
    const first = settle(null, result(i + 1), [], 0);
    expect(first.amount).toBe(pay + (i === 0 ? 60 : i < 3 ? 25 : 0));
    expect(settle(first.book, result(i + 1), [], 0).amount).toBe(pay);
  }
  const fifth = settle(null, result(5, 60, 1), [], 0);
  expect(fifth.pay.tired).toBe(true);
  expect(settle(null, result(5), [], 0).pay.tired).toBe(false);
  const bronze = settle(fifth.book, result(3, 60, 1), [], 1);
  expect(bronze.amount).toBe(112 + 25);
  expect(bronze.pay.snack).toBe("berry");
  // Win + new cup record + beaten ghost, at the Sunset purse.
  const win = settle(bronze.book, result(1, 55, 1), [], 1, 58);
  expect(win.amount).toBe(240 + 60 + 10 + 5);
  // Later in the day everything but the first win is a quarter.
  expect(racePay(win.pay.lines, 0.25)).toBe(60 + 64);
  expect(win.pay.snack).toBe("acorn");
  // Another of the player's Finiboos gets the prize for the place, but the firsts are already won.
  expect(settle(null, result(1, 55, 1), [], 0, 0, [win.book]).amount).toBe(240);
  expect(settle(null, result(1, 55, 0), [], 0, 0, [win.book]).amount).toBe(150 + 60);
});
it("keeps each cup's fastest trace even if a slower drive wins gold", () => {
  const trace = [
    [0, 0, 0, 0],
    [2, 50, 2, 4],
  ];
  const fast = settle(null, result(2, 50), trace, 0);
  const win = settle(fast.book, result(1, 54), [], 1);
  expect(win.book.cups?.[0]).toMatchObject({ place: 1, time: 50, trace });
  expect(ghostAt(trace, 1)).toEqual({ distance: 25, lane: 1, height: 2 });
  expect(ghostAt(trace, 3)).toBeNull();
});
const input = { gas: true, steer: 0, drift: false };
it("commits a driver to the fork until the divider ends", () => {
  const r = newRace(),
    c = r.cars[0];
  Object.assign(c, { distance: 238, lane: 1, speed: 24 });
  for (let i = 0; i < 24; i++) step(r, { ...input, steer: -1 }, 1 / 90);
  expect(c.branch).toBe(1);
  expect(c.lane).toBeGreaterThan(island(c.distance));
  c.distance = 277;
  step(r, input, 1 / 90);
  expect(c.branch).toBe(0);
});
it("uses the same rolling acorn position for players and rivals and respects protection", () => {
  for (const i of [0, 1, 2, 3]) {
    const r = newRace();
    const c = r.cars[i];
    Object.assign(c, {
      distance: 132.95,
      speed: 25,
      lane: obstacleLane(133, 1 / 90),
      shield: i === 2 ? 1 : 0,
      phase: i === 3 ? 1 : 0,
    });
    step(r, input, 1 / 90);
    expect(!!c.slow).toBe(i < 2);
  }
});
