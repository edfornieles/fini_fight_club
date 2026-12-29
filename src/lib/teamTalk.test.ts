import { describe, expect, it } from "vitest";
import { sorted } from "./sportscore";
import { resultLines, teamsIn } from "./teamTalk";

const names = (said: string, known: string[] = []) => teamsIn(said, known).map((p) => p.name);
describe("a team in the talk", () => {
  it("is found however it's typed, and only when the talk is about sport", () => {
    expect(names("did you see arsenal lost")).toEqual(["Arsenal"]);
    expect(names("i live near arsenal tube")).toEqual([]);
    expect(names("man city beat chelsea lol")).toEqual(["Manchester City", "Chelsea"]);
    expect(names("leicester got thrashed, 5-0")).toEqual(["Leicester City"]);
    expect(names("did the lakers win")).toEqual(["Los Angeles Lakers"]);
    expect(names("it was magic when we won")).toEqual([]);
    expect(names("we play sheffield in the cup")).toEqual([]);
    expect(names("im reading a book about football")).toEqual([]);
    expect(names("Reading won")).toEqual(["Reading"]);
    expect(names("i was in goal and we lost 4-0")).toEqual([]);
  });
  it("is the one it knows they support, when they don't say", () => {
    expect(names("we lost again", ["Supports Liverpool (told you 3 days ago)"])).toEqual(["Liverpool"]);
    expect(names("we lost again", ["Went to Liverpool on holiday"])).toEqual([]);
    expect(names("chelsea won", ["Supports Liverpool"])).toEqual(["Chelsea"]);
  });
});
describe("the message before", () => {
  const after = (last: string) => teamsIn(["did arsenal win", last]).map((p) => p.name);
  it("counts only while they're still on about it", () => {
    expect(after("and who's next?")).toEqual(["Arsenal"]);
    expect(after("what was the score")).toEqual(["Arsenal"]);
    expect(after("i had toast")).toEqual([]);
    expect(after("chelsea won too")).toEqual(["Chelsea"]);
    expect(teamsIn(["i live near arsenal", "who are you"])).toEqual([]);
  });
});
describe("its results", () => {
  const now = Date.parse("2026-12-28T20:00Z"), game = (time: string, h: number | null, a: number | null, status: string, home = true, live_minute: number | null = null) => ({ home: home ? "Arsenal" : "Leeds", away: home ? "Leeds" : "Arsenal", home_slug: home ? "arsenal" : "leeds-united", away_slug: home ? "leeds-united" : "arsenal", home_score: h, away_score: a, status, live_minute, time });
  it("put its own score first, home or away", () => {
    const l = resultLines("Arsenal", "arsenal", sorted([game("2026-12-26T15:00Z", 4, 0, "finished", false), game("2026-12-27T15:00Z", 2, 1, "finished"), game("2026-12-31T15:00Z", null, null, "upcoming")], "arsenal", "soccer", now), now);
    expect(l[0]).toMatch(/^Arsenal beat Leeds\S* ?\S* ?2-1 at home yesterday\.$/);
    expect(l[1]).toMatch(/^Arsenal lost to Leeds.* 0-4 away on Saturday,? 26 December\.$/);
    expect(l[2]).toMatch(/^Next: Arsenal play Leeds.* at home on Thursday/);
  });
  it("a week or more back isn't called Sunday, or it sounds like the last one", () => {
    expect(resultLines("Arsenal", "arsenal", sorted([game("2026-12-20T15:00Z", 3, 2, "finished")], "arsenal", "soccer", now), now)[0]).toMatch(/ 8 days ago, on 20 December\.$/);
  });
  it("say when it's still on", () => {
    expect(resultLines("Arsenal", "arsenal", sorted([game("2026-12-28T19:15Z", 1, 2, "live", true, 45)], "arsenal", "soccer", now), now)[0]).toMatch(/^RIGHT NOW: Arsenal are playing .*1-2 after 45 minutes/);
  });
});
