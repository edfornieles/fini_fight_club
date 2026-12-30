import { describe, expect, it } from "vitest";
import type { BattleLog, FiniRecord } from "../state/dojoStore";
import { isRude } from "../lib/rude";
import { roster } from "./run/roster";
import { hopeOf, mindOf, standOf } from "../world/minds";
import { thinkersOf } from "../world/thinkers";
import { agoWords, battlesOf, racesOf } from "./budLife";

const now = 1_800_000_000_000, hour = 36e5;
const record = (fought: number, won: number): FiniRecord => ({ fought, won, knockouts: 0, damage: 0, best: 0, megas: 0, fainted: 0 });
const battle = (o: Partial<BattleLog>): BattleLog => ({ at: now - hour, outcome: "them", rival: "Player team", round: 1, star: 0, ids: [1207], ko: {}, ...o });

describe("what a Finiboo knows about its own life", () => {
  it("knows the race it has just run, even when it wasn't its best", () => {
    const book = { best: 61.2, place: 1, races: 3, wins: 1, tracks: { wood: { best: 61.2, place: 1, races: 3, wins: 1 } }, last: { at: now - 5 * 60000, track: "wood" as const, cup: 0, place: 4, time: 70.04 } };
    const said = racesOf(book, now).join(" ");
    expect(said).toContain("5 minutes ago, Meadow Cup on Acornwood Circuit. You came fourth of 5 in 1 min 10.0 s.");
    expect(said).toContain("raced 3 times and won once");
  });
  it("copes with records from before the latest race was kept", () => {
    expect(racesOf({ best: 61, place: 2, races: 2, wins: 0 }, now).join(" ")).toMatch(/raced twice and won none.*don't remember which race/);
  });
  it("says so when it has never raced or fought", () => {
    expect(racesOf(null, now)).toEqual(["You have never raced in Rally."]);
    expect(battlesOf(1207, [], record(0, 0), now)).toEqual(["You have never been in a Fight Club battle."]);
  });
  it("tells only the battles it was in, and never says 'Player team'", () => {
    const said = battlesOf(1207, [battle({}), battle({ ids: [10], rival: "Not mine" }), battle({ outcome: "you", rival: "Mossy Knights", at: now - 30 * hour, star: 1207, ko: { 1207: 2 } })], record(7, 1), now).join(" ");
    expect(said).toContain("1 hour ago: lost to another player's team.");
    expect(said).toContain("yesterday: won against Mossy Knights, and you knocked out 2; you were the star of it.");
    expect(said).not.toMatch(/Player team|Not mine/);
  });
  it("counts days", () => expect(agoWords(72 * hour)).toBe("3 days ago"));
});

it("has a mind of its own for each one in the game, short enough to be sent whole", () => {
  const minds = roster.map((f) => mindOf(f.tokenId, f.family));
  expect(new Set(minds).size).toBe(roster.length);
  for (const m of minds) { expect(m.length).toBeLessThan(700); }
  const hopes = roster.map((f) => hopeOf(f.tokenId));
  expect(new Set(hopes).size).toBe(34); // the first thirty and the three new specials have their own; the rest of Gen 1 share one
  for (const h of hopes) expect(h.length).toBeLessThan(260); // the chat cuts it there
  expect(mindOf(5555, "XTZ")).toContain("slow things");
});

it("gives each one three thinkers, always one from Mark Fisher's circle, short enough to be sent whole", () => {
  for (const id of [...roster.map((f) => f.tokenId), 5555, 9999]) {
    const three = thinkersOf(id);
    expect(new Set(three).size, String(id)).toBe(3);
    expect(three[0]).toMatch(/Fisher|Jameson/);
    for (const t of three) expect(t.length, t).toBeLessThan(320);
  }
  expect(new Set(roster.map((f) => thinkersOf(f.tokenId).join())).size).toBeGreaterThan(100); // hundreds of Gen 1 share a set
});

it("ignores swearing, not Arsenal, Dickens or a question about sexism", () => {
  for (const t of ["did Arsenal win?", "Dickens is so long", "is sexism worse in sport", "how do cockroaches survive", "sex cells in biology", "what does a cocktail party effect mean", "crap, I failed"]) expect(isRude(t), t).toBe(false);
  for (const t of ["you dickhead", "fuck off", "send nudes", "kys", "suck my cock"]) expect(isRude(t), t).toBe(true);
});

it("gives each of the first 30 its own thought about who does the work, short enough to be sent whole", () => {
  const own = [1077, 1029, 1081, 1068, 1046, 1045, 121, 1083, 1024, 1179, 1095, 10, 1214, 1004, 1052, 1075, 1145, 1030, 1563, 1071, 1565, 1207, 112, 1020, 2078, 1003, 1034, 1039, 1251, 1].map(standOf);
  expect(new Set(own).size).toBe(30);
  for (const s of [...own, standOf(9999)]) { expect(s).toContain("Your doubt:"); expect(s.length).toBeLessThanOrEqual(320); }
});
