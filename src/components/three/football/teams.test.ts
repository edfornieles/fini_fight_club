import { describe, expect, it } from "vitest";
import { dressed, NO_GAME } from "./days";
import { apart, askFor, kitOf, look, PICKS, plain, tabOf, teamCalled, TEAMS } from "./teams";

describe("teams", () => {
  it("each have three colours, and the first two can be told apart", () => {
    for (const t of TEAMS) {
      expect(t.colours.length, t.name).toBe(3);
      for (const c of t.colours) expect(c, t.name).toMatch(/^#[0-9a-f]{6}$/);
      expect(apart(t.colours[0], t.colours[1]), t.name).toBeGreaterThan(110);
    }
  });
  it("are each there once", () => { const all = TEAMS.map((t) => `${plain(t.name)} ${t.sports[0]}`); expect(new Set(all).size).toBe(all.length); });
  it("hold every league in full", () => {
    const n = (g: string) => TEAMS.filter((t) => t.group === g).length;
    expect([n("NFL"), n("NBA"), n("WNBA"), n("MLB"), n("NHL"), n("MLS")]).toEqual([32, 30, 15, 30, 32, 30]);
  });
  it("are known however their name is written", () => {
    expect(teamCalled("Brighton &amp; Hove Albion")?.name).toBe("Brighton and Hove Albion");
    expect(teamCalled("Atletico Madrid")?.colours[0]).toBe("#cb3524");
    expect(teamCalled("St Louis Blues", "hockey")?.name).toBe("St. Louis Blues");
    expect(teamCalled("Rangers", "hockey")).toBeNull();
  });
  it("keep a stranger's colours, but never two alike", () => {
    expect(kitOf("Nobody Town", "soccer", ["#112233", "#112234"]).colours.slice(0, 2)).toEqual(["#112233", "#ffffff"]);
    expect(tabOf("Nobody Town")).toEqual(["#a9b4c4", "#cfd6e0"]);
  });
  it("can be found by typing, colleges once for each sport", () => {
    expect(look("lakers")[0].value).toBe("Los Angeles Lakers");
    expect(look("alabama").map((p) => p.value)).toEqual(["Alabama Crimson Tide football", "Alabama Crimson Tide basketball"]);
    expect(askFor("Alabama Crimson Tide basketball")).toMatchObject({ q: "Alabama", sport: "basketball" });
    expect(askFor("Some Village FC")).toEqual({ value: "", q: "Some Village FC", sport: null, id: "" });
    expect(new Set(PICKS.map((p) => p.id)).size).toBe(PICKS.length);
    for (const p of PICKS) expect(askFor(p.value).sport, p.value).toBe(p.sports[0]);
  });
  it("dress the ground", () => expect(dressed({ ...NO_GAME, us: "Celtic", colours: ["#000000", "#ffff00"] })).toMatchObject({ sport: "soccer", look: "hoops", colours: ["#018749", "#ffffff", "#ffd700"] }));
});
