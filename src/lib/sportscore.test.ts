import { afterEach, describe, expect, it, vi } from "vitest";
import { PICKS } from "../components/three/football/teams";
import { SLUGS } from "../components/three/football/slugs";
import { gameOf } from "./football";
import { lively, moodSourceById } from "./moodSources";
import { type Match, sorted } from "./sportscore";

const now = Date.parse("2026-12-28T13:00:00Z");
const match = (time: string, home: string, h: number | null, a: number | null, away: string, status = "finished"): Match => ({ time: `${time}:00+00:00`, home, away, home_slug: home.toLowerCase().replace(/ /g, "-"), away_slug: away.toLowerCase().replace(/ /g, "-"), home_score: h, away_score: a, status });
const arsenal = { idTeam: "arsenal", strTeam: "Arsenal", strSport: "Soccer" };

describe("results from SportScore", () => {
  it("counts an away game from its own side, latest first", () => {
    const { results, next } = sorted([match("2026-12-30T19:30", "Fulham", null, null, "Arsenal", "upcoming"), match("2026-12-20T15:00", "Arsenal", 2, 0, "Everton"), match("2026-12-27T17:30", "Crystal Palace", 1, 3, "Arsenal")], "arsenal", "soccer", now);
    expect(results.map((r) => r.strHomeTeam)).toEqual(["Crystal Palace", "Arsenal"]);
    expect(gameOf(arsenal, results, next, now)).toMatchObject({ kind: "win", score: [3, 1], foe: "Crystal Palace", home: false, form: "WW", sleeps: 2 });
  });
  it("leaves out games that were called off, and ones that aren't theirs", () =>
    expect(sorted([match("2026-12-27T15:00", "Arsenal", null, null, "Everton", "postponed"), match("2026-12-27T15:00", "Leeds", 1, 0, "Everton")], "arsenal", "soccer", now)).toEqual({ results: [], next: null }));
  it("knows a game is on, then waits for the score, then looks ahead", () => {
    const all = [match("2026-12-28T15:00", "Arsenal", null, null, "Everton", "upcoming"), match("2027-01-02T15:00", "Leeds", null, null, "Arsenal", "upcoming")];
    const at = (t: string) => { const when = Date.parse(t), { results, next } = sorted(all, "arsenal", "soccer", when); return gameOf(arsenal, results, next, when); };
    expect(at("2026-12-28T15:30Z")).toMatchObject({ kind: "playing", foe: "Everton" });
    expect(at("2026-12-28T18:00Z")).toMatchObject({ kind: "match", foe: "Everton", score: null });
    expect(at("2026-12-29T18:00Z")).toMatchObject({ foe: "Leeds" });
  });
  it("never takes a missing score for nil, or a game still on for a result", () => {
    expect(sorted([match("2026-12-27T15:00", "Arsenal", null, null, "Everton")], "arsenal", "soccer", now).results).toEqual([]);
    expect(sorted([match("2026-12-28T12:30", "Arsenal", 1, 0, "Everton", "live")], "arsenal", "soccer", now).results).toEqual([]);
  });
  // Al Ahly's game of 28 Dec 2026, as it was told in the 59th minute.
  const live = { ...match("2026-12-28T18:00", "Al Ahly FC", 2, 0, "Ittihad Alexandria SC", "live"), home_score: "2", away_score: "0", live_minute: "59" };
  it("follows a game while it is on, into extra time too", () => {
    const at = (t: string) => { const when = Date.parse(t), { results, next } = sorted([live], "al-ahly-fc", "soccer", when); return gameOf({ idTeam: "al-ahly-fc", strTeam: "Al Ahly", strSport: "Soccer" }, results, next, when); };
    expect(at("2026-12-28T19:22Z")).toMatchObject({ kind: "playing", us: "Al Ahly", foe: "Ittihad Alexandria SC", score: [2, 0], minute: 59 });
    expect(at("2026-12-28T20:30Z").kind).toBe("playing");
    expect(at("2026-12-29T03:30Z").kind).not.toBe("playing");
  });
  it("believes in a tip-off at midnight", () => {
    const tip = Date.parse("2026-12-29T00:00Z"), { results, next } = sorted([match("2026-12-29T00:00", "Miami Heat", null, null, "Orlando Magic", "upcoming")], "miami-heat", "basketball", now);
    expect(gameOf({ idTeam: "miami-heat", strTeam: "Miami Heat", strSport: "Basketball" }, results, next, now).next).toBe(tip);
  });
  it("has an address for every football and basketball team we offer, each its own", () => {
    const ours = PICKS.filter((p) => /soccer|basketball/.test(p.sports[0]));
    expect(ours.filter((p) => !SLUGS[p.value]).map((p) => p.value)).toEqual([]);
    expect(new Set(ours.map((p) => `${p.sports[0]} ${SLUGS[p.value]}`)).size).toBe(ours.length);
  });
});

describe("whose scores they are", () => {
  afterEach(() => vi.unstubAllGlobals());
  const answer = (up: boolean) => vi.fn(async (url: string) => {
    const day = new Date(Date.now() - 864e5).toISOString();
    if (url.includes("sportscore.com")) return up ? Response.json({ matches: [{ ...match("2026-12-27T17:30", "Crystal Palace", 1, 1, "Arsenal"), time: day }] }) : new Response("", { status: 429 });
    if (url.startsWith("/api/sports")) return Response.json({ team: { idTeam: "133604", strTeam: "Arsenal", strSport: "Soccer" }, results: [{ idHomeTeam: "133604", strHomeTeam: "Arsenal", strAwayTeam: "Leeds", intHomeScore: "2", intAwayScore: "0", dateEvent: day.slice(0, 10) }] });
    return new Response("", { status: 404 });
  });
  const ask = () => moodSourceById("sports")!.resolve({ team: "Arsenal" }, { tokenId: 1 });
  it("says SportScore when it was SportScore", async () => {
    vi.stubGlobal("fetch", answer(true));
    expect(await ask()).toMatchObject({ credit: { words: "Data by SportScore" }, now: expect.stringContaining("drew with Crystal Palace 1–1") });
  });
  it("is happy while they're ahead and sad while they're behind, and lets neither count for the games yet", async () => {
    const on = (h: number, a: number) => vi.fn(async () => Response.json({ matches: [{ ...match("2026-12-27T17:30", "Fulham", h, a, "Arsenal", "live"), time: new Date(Date.now() - 36e5).toISOString() }] }));
    vi.stubGlobal("fetch", on(0, 1));
    const up = await ask();
    expect(up).toMatchObject({ mood: "happy", now: "Arsenal winning 1–0 against Fulham right now." });
    expect([up.form, lively(up)]).toEqual([undefined, true]);
    vi.stubGlobal("fetch", on(2, 1));
    expect(await ask()).toMatchObject({ mood: "sad", now: "Arsenal losing 1–2 to Fulham right now." });
  });
  it("falls back to TheSportsDB, and thanks them instead", async () => {
    vi.stubGlobal("fetch", answer(false));
    const r = await ask();
    expect(r.credit).toBeUndefined();
    expect(r.now).toContain("beat Leeds 2–0");
  });
});
