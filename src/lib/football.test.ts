import { describe, expect, it } from "vitest";
import { coloursOf, gameOf } from "./football";

const us = { idTeam: "9", strTeam: "Reds", strColour1: "#EF0107", strColour2: "#FFFFFF" }, now = Date.parse("2026-12-27T13:00:00Z");
const game = (day: string, h: number | null, a: number | null, more = {}) => ({ idHomeTeam: "9", strHomeTeam: "Reds", strAwayTeam: "Blues", intHomeScore: h, intAwayScore: a, dateEvent: day, strTimestamp: `${day}T15:00:00`, ...more });

describe("a football fan's day", () => {
  it("celebrates a fresh win, and a big one more", () => {
    expect(gameOf(us, [game("2026-12-26", 2, 1)], null, now)).toMatchObject({ kind: "win", score: [2, 1], foe: "Blues", form: "W", home: true });
    expect(gameOf(us, [game("2026-12-26", 4, 0)], null, now).kind).toBe("bigwin");
  });
  it("counts goals from its own side when it plays away", () =>
    expect(gameOf(us, [game("2026-12-26", 3, 0, { idHomeTeam: "4", strHomeTeam: "Blues", strAwayTeam: "Reds" })], null, now)).toMatchObject({ kind: "bigloss", score: [0, 3], foe: "Blues", home: false }));
  it("doesn't sulk all week", () => expect(gameOf(us, [game("2026-12-21", 0, 1)], game("2026-12-30", null, null), now)).toMatchObject({ kind: "match", sleeps: 3, score: null }));
  it("knows when it is today, when it is on, and when it's over with no score yet", () => {
    const today = game("2026-12-27", null, null), at = (t: string) => gameOf(us, [game("2026-12-20", 1, 1)], today, Date.parse(`2026-12-27T${t}:00Z`)).kind;
    expect([at("13:00"), at("15:30"), at("18:00")]).toEqual(["matchday", "playing", "match"]);
  });
  it("rests when there is nothing on, and never takes a missing score for nil", () => {
    expect(gameOf(us, [], null, now).kind).toBe("rest");
    expect(gameOf(us, [game("2026-12-26", null, null)], null, now).score).toBeNull();
  });
  it("paints in two colours that can be told apart", () => {
    expect(coloursOf(us).slice(0, 2)).toEqual(["#ef0107", "#ffffff"]);
    expect(coloursOf({ strTeam: "Whites", strColour1: "#ffffff", strColour2: "#fffffe" }).slice(0, 2)).toEqual(["#ffffff", "#33283f"]);
  });
  it("wears the shirt it plays in, not the badge", () =>
    expect(coloursOf({ strTeam: "Manchester United", strSport: "Soccer", strColour1: "#d81920", strColour2: "#fbe122" })).toEqual(["#da291c", "#ffffff", "#1b1b1f"]));
});

describe("American sports", () => {
  const nfl = { idTeam: "9", strTeam: "Reds", strSport: "American Football" };
  it("knows a big win from a small one in each sport", () => {
    expect(gameOf(nfl, [game("2026-12-26", 20, 10)], null, now)).toMatchObject({ kind: "win", sport: "gridiron" });
    expect(gameOf(nfl, [game("2026-12-26", 38, 10)], null, now).kind).toBe("bigwin");
    expect(gameOf({ ...nfl, strSport: "Basketball" }, [game("2026-12-26", 101, 119)], null, now).kind).toBe("loss");
    expect(gameOf({ ...nfl, strSport: "Ice Hockey" }, [game("2026-12-26", 1, 5)], null, now).kind).toBe("bigloss");
  });
  it("believes in midnight only when the clock there says evening", () => {
    const late = { strTimestamp: "2026-12-28T00:00:00", dateEventLocal: "2026-12-27", strTimeLocal: "19:00:00" };
    expect(gameOf(nfl, [], game("2026-12-28", null, null, late), now).kick).toBe(Date.parse("2026-12-28T00:00:00Z"));
    expect(gameOf(nfl, [], game("2026-12-28", null, null, { strTimestamp: "2026-12-28T00:00:00" }), now).kick).toBe(0);
  });
  it("doesn't take a score so far for the end", () => {
    const on = game("2026-12-27", 7, 14, { strStatus: "Q2" }), at = Date.parse("2026-12-27T16:30:00Z");
    expect(gameOf(nfl, [on], on, at)).toMatchObject({ kind: "playing", score: null });
    expect(gameOf(nfl, [{ ...on, strStatus: "FT" }], null, at)).toMatchObject({ kind: "loss", score: [7, 14] });
  });
});
