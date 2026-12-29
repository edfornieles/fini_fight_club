import { expect, it } from "vitest";
import { sulkPay } from "./sulkPay";

it("pays more for winning, for later skies and for pressing together, and less after the day's five", () => {
  const day = { won: true, sky: 0, together: false };
  expect(sulkPay(day)).toBe(100);
  expect(sulkPay({ ...day, sky: 2 })).toBe(150);
  expect(sulkPay({ ...day, together: true })).toBe(110);
  expect(sulkPay({ won: false, sky: 2, together: false })).toBe(30);
  expect(sulkPay(day, 0.25)).toBe(25);
});
