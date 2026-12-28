import { expect, it } from "vitest";
import { countGame, fullLeft, nextShare, shareOf, type GamesPaid } from "./fullPay";

const T = Date.UTC(2026, 11, 28, 22);
it("pays five in full, then a quarter, and starts again the next day", () => {
  let g: GamesPaid | undefined;
  const shares = Array.from({ length: 7 }, () => { const s = nextShare(g, T); g = countGame(g, T); return s; });
  expect(shares).toEqual([1, 1, 1, 1, 1, 0.25, 0.25]);
  expect([fullLeft(g, T), fullLeft(g, T + 3 * 36e5)]).toEqual([0, 5]);
  expect(countGame(g, T + 3 * 36e5)).toEqual({ day: "2026-12-29", used: 1 });
});
it("never pays nothing for something", () => {
  expect([shareOf(5, 0.25), shareOf(1, 0.25), shareOf(0, 0.25), shareOf(147)]).toEqual([1, 1, 0, 147]);
});
