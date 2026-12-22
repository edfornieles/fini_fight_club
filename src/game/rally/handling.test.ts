import { it, expect } from "vitest";
import { driftTier, steerKart } from "./handling";
import { newRace, step } from "./race";
import { pods } from "./course";
import { tickItems, useItem } from "./items";

it("turns in progressively, then catches a slide on opposite lock", () => {
  const c = newRace().cars[0];
  c.speed = 28;
  steerKart(c, 1, 0, true, 1 / 90);
  expect(c.rack).toBeGreaterThan(0);
  expect(c.rack).toBeLessThan(1);
  for (let i = 0; i < 18; i++) steerKart(c, 1, 0, true, 1 / 90);
  expect(c.slide).toBeGreaterThan(6);
  for (let i = 0; i < 24; i++) steerKart(c, -1, 0, true, 1 / 90);
  expect(c.steerYaw).toBeLessThan(0);
  expect(c.slide).toBeLessThan(0);
});
it("pays distinct boosts at all three drift thresholds", () => {
  const values = [0.41, 0.42, 0.69, 1];
  expect(values.map(driftTier)).toEqual([0, 1, 2, 3]);
  let last = -1;
  for (const charge of values) {
    const r = newRace();
    r.charge = charge;
    step(r, { gas: true, drift: false, steer: 0 }, 1 / 90);
    expect(r.boost).toBeGreaterThan(last);
    expect(r.charge).toBe(0);
    last = r.boost;
  }
});
it("locks a freshly collected box until its reveal finishes", () => {
  const r = newRace(),
    c = r.cars[0];
  Object.assign(c, { distance: pods[0][0] - 0.01, lane: pods[0][1], speed: 23 });
  const input = { gas: true, drift: false, steer: 0 };
  step(r, input, 1 / 90);
  expect(c.held).toBeTruthy();
  expect(useItem(r, 0)).toBeUndefined();
  for (let i = 0; i < 51; i++) step(r, input, 1 / 90);
  expect(useItem(r, 0)).toBeTruthy();
});
it("consumes a saved pearl to block one shot", () => {
  const r = newRace();
  r.cars[0].held = "Acorn";
  Object.assign(r.cars[1], { distance: 2, lane: 0, held: "Pearl" });
  useItem(r, 0);
  tickItems(r, 1 / 90);
  expect(r.cars[1]).toMatchObject({ held: null, slow: 0 });
  expect(r.shots).toHaveLength(0);
});
it("bursts Fizz at the landing point and leaves the owner alone", () => {
  const r = newRace();
  r.cars[0].held = "Fizz";
  r.cars[1].distance = 34;
  useItem(r, 0);
  for (let i = 0; i < 71; i++) tickItems(r, 1 / 90);
  expect(r.cars[1].slow).toBeGreaterThan(0);
  expect(r.cars[0].slow).toBe(0);
  expect(r.shots).toHaveLength(0);
});
