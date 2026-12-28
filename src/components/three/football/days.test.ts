import { describe, expect, it } from "vitest";
import { behind, type Game, NO_GAME, notice, swing } from "./days";

const on = (us: number, them: number, more: Partial<Game> = {}): Game => ({ ...NO_GAME, kind: "playing", us: "Reds", foe: "Blues", score: [us, them], ...more });

describe("what just happened in a game", () => {
  it("cheers our goal and groans at theirs, and not at one taken back", () => {
    expect([swing(on(0, 0), on(1, 0)), swing(on(1, 0), on(1, 1)), swing(on(1, 0), on(0, 0)), swing(on(1, 0), on(1, 0))]).toEqual([1, -1, 0, 0]);
  });
  it("only minds a basket when it changes who is ahead, or gets a team well clear", () => {
    const b = (u: number, t: number) => on(u, t, { sport: "basketball" });
    expect([swing(b(50, 51), b(53, 51)), swing(b(53, 51), b(55, 51)), swing(b(55, 54), b(55, 57)), swing(b(70, 51), b(72, 51)), swing(b(40, 59), b(40, 62))]).toEqual([1, 0, -1, 1, -1]);
  });
  it("says nothing about the first look, another game, or one that's over", () => {
    expect([swing(null, on(2, 0)), swing(on(0, 0, { foe: "Greens" }), on(1, 0)), swing(on(0, 0), on(1, 0, { kind: "win" }))]).toEqual([0, 0, 0]);
  });
  it("knows when they are losing, and only while it is on", () => expect([behind(on(1, 2)), behind(on(1, 1)), behind(on(0, 0, { score: null })), behind(on(1, 2, { kind: "loss" }))]).toEqual([true, false, false, false]));
  it("puts the minute on the board when it knows it", () => {
    expect(notice(on(1, 0, { minute: 67 }))).toBe("PLAYING NOW 67'");
    expect(notice(on(1, 0))).toBe("PLAYING NOW");
  });
});
