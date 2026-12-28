import { beforeEach, expect, it, vi } from "vitest";

const kept = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k) });
const { MOST_AT_ONCE, pendingCredits, useAccount } = await import("./accountStore");
const { payout } = await import("../game/rally/career");

beforeEach(() => {
  kept.clear();
  useAccount.setState({ id: "player", hand: undefined, starters: [1077, 1029, 1081], bench: [], stars: 10 });
});

it("sends the biggest race reward in credits the server takes", () => {
  const most = payout(1, 2, { firstWin: true, personalBest: true, ghostBeaten: true }).total;
  expect(most).toBeGreaterThan(MOST_AT_ONCE);
  useAccount.getState().addStars(most);
  const sent = pendingCredits("player");
  expect(sent.every((c) => c.amount > 0 && c.amount <= MOST_AT_ONCE)).toBe(true);
  expect(sent.reduce((n, c) => n + c.amount, 0)).toBe(most);
  expect(new Set(sent.map((c) => c.id)).size).toBe(sent.length);
  expect(useAccount.getState().stars).toBe(10 + most);
});

it("keeps an ordinary reward whole", () => {
  useAccount.getState().addStars(MOST_AT_ONCE);
  expect(pendingCredits("player").map((c) => c.amount)).toEqual([MOST_AT_ONCE]);
});
