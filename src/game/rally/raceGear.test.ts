import { expect, test, vi } from "vitest";
import { GEAR, GEAR_LIST } from "../gear";
import { recordKey, standings } from "./records";
import { award, boardTime, launch, newRace, step } from "./race";
import { spared, slowFor } from "./items";
import { cups } from "./career";

const steady = { gas: true, drift: false, steer: 0 };

test("each piece of gear does its one small thing", () => {
  const boots = newRace(1, 0, "wood", GEAR.starboots.race), bare = newRace(1);
  launch(boots, 1.6);
  launch(bare, 1.6);
  expect(boots.boost - bare.boost).toBeCloseTo(GEAR.starboots.race.start!);
  const late = newRace(1, 0, "wood", GEAR.starboots.race);
  launch(late, 2.5);
  expect(late.boost).toBe(0);

  const helmet = newRace(1, 0, "wood", GEAR.acornhelm.race);
  expect([spared(helmet, 1), spared(helmet, 0), spared(helmet, 0)]).toEqual([false, true, false]);

  const cape = newRace(1, 0, "wood", GEAR.teacosy.race);
  expect(slowFor(cape, 0, 1)).toBeLessThan(1);
  expect(slowFor(cape, 1, 1)).toBe(1);

  const scarf = newRace(1, 0, "wood", GEAR.chiliscarf.race);
  for (const r of [scarf, bare]) {
    r.charge = 1;
    r.boost = 0;
    r.cars[0].speed = 25;
    step(r, steady, 1 / 90);
  }
  expect(scarf.boost - bare.boost).toBeCloseTo(GEAR.chiliscarf.race.drift!);

  expect(newRace(1, 0, "wood", GEAR.berrypack.race).cars.map((c) => c.chain)).toEqual([1, 0, 0, 0, 0]);
});

test("a time raced in gear is theirs to keep, but never goes on the shared board", () => {
  const race = (time: number, gear = {}) => Object.assign(newRace(1, 0, "wood", gear), { elapsed: time, place: 1 });
  const first = award(null, race(60, GEAR.starboots.race));
  expect([first.best, boardTime(first)]).toEqual([60, null]);
  const second = award(first, race(64));
  expect([second.best, boardTime(second)]).toEqual([60, 64]);
  const third = award(second, race(50, GEAR.acornhelm.race));
  expect([third.best, boardTime(third)]).toEqual([50, 64]);
  // Records from before gear mattered were all fair.
  expect(boardTime(award({ best: 58, place: 2, races: 3, wins: 0 }, race(50, GEAR.acornhelm.race)))).toBe(58);
});

test("gear never lifts top speed, and only the player's own Finiboo has any", () => {
  for (const g of GEAR_LIST) {
    const r = newRace(3, cups.length - 1, "wood", g.race);
    let top = 0;
    while (r.elapsed < 12) {
      step(r, steady, 1 / 90);
      top = Math.max(top, r.cars[0].speed);
    }
    expect(top).toBeLessThanOrEqual(39.01);
  }
});

test("keeps times raced in gear off this device's own leaderboard", () => {
  const book = (best: number, board?: number | null) => JSON.stringify({ best, board, place: 1, races: 2, wins: 1 });
  const saved: Record<string, string> = { [recordKey("me", 1)]: book(50, 64), [recordKey("me", 2)]: book(48, null), [recordKey("me", 3)]: book(60) };
  vi.stubGlobal("localStorage", { getItem: (k: string) => saved[k] ?? null });
  expect(standings("me", [1, 2, 3].map((tokenId) => ({ tokenId }))).map(({ f, book }) => [f.tokenId, book.best])).toEqual([[3, 60], [1, 64]]);
  vi.unstubAllGlobals();
});

test("a linked thing's good or bad day only nudges the rivals, never the player's own kart", () => {
  const drive = (edge: number) => {
    const r = newRace(7, 0, "wood", {}, edge);
    launch(r, 1.6);
    for (let i = 0; i < 180; i++) step(r, { gas: true, drift: false, steer: 0, drop: false }, 1 / 90);
    return r;
  };
  const [bad, plain, good] = [-0.03, 0, 0.03].map(drive);
  expect([bad.cars[0].speed, good.cars[0].speed]).toEqual([plain.cars[0].speed, plain.cars[0].speed]);
  expect([bad.rivals, plain.rivals, good.rivals]).toEqual([1.005, 1, 0.995]);
  expect(good.cars[1].distance).toBeLessThan(plain.cars[1].distance);
  expect(bad.cars[1].distance).toBeGreaterThan(plain.cars[1].distance);
});
