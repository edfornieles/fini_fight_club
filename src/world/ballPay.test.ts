import { expect, it } from "vitest";
import { apply, cleanHome, deed, emptyHome, jobsFor, type Home } from "./home";
import { ballPay, ballsLeft } from "./ballPay";

const NOON = Date.parse("2026-12-28T12:00:00Z"), DAY = 864e5, PIP = 1077, BO = 1081;
const play = (h: Home, hits: number, at = NOON, fini = PIP) => apply(h, deed({ do: "play", fini, hits }, at));

it("pays 5 Stars a game, five games a day, whoever you play with", () => {
  expect(jobsFor("2026-12-28")).not.toContain("play");
  let h = emptyHome();
  const paid = [4, 9, 3, 30, 5, 12].map((hits, i) => { const o = play(h, hits, NOON, i % 2 ? BO : PIP); h = o.home; return o.stars; });
  expect(paid).toEqual([5, 5, 5, 5, 5, 0]);
  expect(h.owed.reduce((n, o) => n + o.amount, 0)).toBe(25);
  expect(ballsLeft(h, NOON)).toBe(0);
  // Saved and read back, it still remembers, and tomorrow starts again.
  h = cleanHome(JSON.parse(JSON.stringify(h)));
  expect(play(h, 9).stars).toBe(0);
  expect(ballsLeft(h, NOON + 2 * DAY)).toBe(5);
  expect(play(h, 9, NOON + 3 * DAY).home.today.balls).toBe(1);
});
it("pays nothing for a dropped ball, and doesn't use up a game", () => {
  const { home, stars } = play(emptyHome(), 2);
  expect([stars, ballsLeft(home, NOON)]).toEqual([0, 5]);
});
it("pays the daily job as well, on days when playing ball is one", () => {
  expect(jobsFor("2026-12-29")).toContain("play");
  const first = play(emptyHome(), 3, NOON + DAY);
  expect([first.stars, play(first.home, 3, NOON + DAY).stars]).toEqual([25, 5]);
});
it("reads a home saved before games paid", () => {
  expect(cleanHome({ begun: true, today: { day: "2026-12-28" } }).today.balls).toBe(0);
});
it("says what a game paid, or why it paid nothing", () => {
  expect(ballPay({ hits: 4, stars: 5, left: 4 })).toBe("+5 Stars. 4 more games pay today.");
  expect(ballPay({ hits: 4, stars: 5, left: 0 })).toBe("+5 Stars. That's all the Stars for ball until tomorrow.");
  expect(ballPay({ hits: 4, stars: 25, left: 1 })).toBe("+25 Stars, with a job done. 1 more game pays today.");
  expect(ballPay({ hits: 1, stars: 0, left: 5 })).toBe("No Stars yet. Hit it 3 times to earn 5.");
  expect(ballPay({ hits: 9, stars: 0, left: 0 })).toBe("No more Stars for ball today. It pays again tomorrow.");
  expect(ballPay({ mine: false, hits: 9, stars: 0, left: 5 })).toMatch(/isn't yours/);
});
