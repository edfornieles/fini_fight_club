import { expect, it } from "vitest";
import { pairHere, toBeat } from "../lib/honeyTrap";
import { askAgainIn, honeyPay } from "./honeyPay";

const now = new Date("2027-01-15T12:00:00");
it("lets in 16 and over, and asks the others again the year after they turn 16", () => {
  expect(askAgainIn(12, 2010, now)).toBeNull();
  expect(askAgainIn(1, 2011, now)).toBe(2028); // turns 16 this month: we don't know if it's been yet
  expect(askAgainIn(2, 2011, now)).toBe(2028);
  expect(askAgainIn(6, 2014, now)).toBe(2031);
  expect(askAgainIn(6, 1980, now)).toBeNull();
});
it("pays less than a race, and a quarter after the day's five", () => {
  expect([honeyPay(true), honeyPay(false), honeyPay(true, 0.25), honeyPay(false, 0.25)]).toEqual([40, 10, 10, 3]);
});
it("reads only a real score from a link", () => {
  expect(toBeat("?beat=486")).toBe(486);
  for (const s of ["", "?beat=", "?beat=0", "?beat=-4", "?beat=1e9", "?beat=<b>", "?beat=12345678"]) expect(toBeat(s)).toBeNull();
});
it("only makes a pair of them when both are in packs", () => {
  const v = (token: number, here = true) => ({ token, here, opens: "2027-01-01", closes: "2027-02-01" });
  expect(pairHere([v(11821), v(11820), v(11818, false)])?.map((x) => x.token)).toEqual([11820, 11821]);
  expect(pairHere([v(11820), v(11821, false)])).toBeNull();
});
