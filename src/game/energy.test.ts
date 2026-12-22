import { expect, it } from "vitest";
import { MAX_ENERGY, REGEN_MS, drawSnacks, energyNow, msToNext, withEnergy } from "./energy";

it("starts full and refills one per hour", () => {
  expect(energyNow(undefined, 0)).toBe(MAX_ENERGY);
  const m = withEnergy(undefined, 0, -3);
  expect(energyNow(m, 0)).toBe(2);
  expect(energyNow(m, REGEN_MS - 1)).toBe(2);
  expect(energyNow(m, REGEN_MS)).toBe(3);
  expect(energyNow(m, REGEN_MS * 10)).toBe(MAX_ENERGY);
});

it("keeps progress toward the next point when changed", () => {
  const m = withEnergy(undefined, 0, -2);
  const later = withEnergy(m, REGEN_MS / 2, 1);
  expect(energyNow(later, REGEN_MS / 2)).toBe(4);
  expect(msToNext(later, REGEN_MS / 2)).toBe(REGEN_MS / 2);
});

it("never goes below zero or above the cap", () => {
  expect(energyNow(withEnergy(undefined, 0, -99), 0)).toBe(0);
  expect(energyNow(withEnergy(withEnergy(undefined, 0, -1), 0, 99), 0)).toBe(MAX_ENERGY);
});

it("draws the same snacks for the same seed", () => {
  expect(drawSnacks(42, 3)).toEqual(drawSnacks(42, 3));
  expect(drawSnacks(42, 5)).toHaveLength(5);
});
