import { beforeEach, expect, it, vi } from "vitest";
vi.mock("./accountStore", () => ({ useAccount: { getState: () => ({ id: "guest" }) } }));
import { askSoon, later, seen, skip, wants } from "./askLove";

const DAY = 864e5, NOW = Date.UTC(2026, 11, 28, 12), kept = new Map<string, string>();
beforeEach(() => { kept.clear(); vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) }); });

it("asks straight after the naming, and still does if they left half way", () => {
  expect(wants()).toBe(null);
  askSoon();
  expect(wants()).toBe("now");
  expect(later(NOW + 5 * DAY)).toBe(false);
});
it("after a no, brings it up on three other days and then lets it be", () => {
  askSoon();
  skip(NOW);
  expect(wants()).toBe(null);
  expect(later(NOW)).toBe(false);
  for (let d = 1; d <= 3; d++) { expect(later(NOW + d * DAY), `day ${d}`).toBe(true); seen(NOW + d * DAY); expect(later(NOW + d * DAY)).toBe(false); }
  expect(later(NOW + 9 * DAY)).toBe(false);
});
it("a no on one of those days doesn't start the counting again", () => {
  seen(NOW);
  skip(NOW);
  seen(NOW + DAY);
  seen(NOW + 2 * DAY);
  expect(later(NOW + 3 * DAY)).toBe(false);
});
