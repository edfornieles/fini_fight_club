import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { BATTLE_CAP, freshLeague, addRace, CUP_BONUS, CUP_MULT, packsFor, racePoints, WIN_PTS } from "../dojo/league";
import { GEAR_RACES } from "../gear";
import { apply, cleanHome, deed, newHome, type Act, type Home } from "../../world/home";
import { useAccount } from "../../state/accountStore";
import { useDojoCareer } from "../../state/dojoStore";
import { careers, recordKey } from "./records";

const T = new Date(2026, 11, 29, 10).getTime();
const PIP = 1145;
let kept: Map<string, string>;
beforeEach(() => {
  kept = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    key: (i: number) => [...kept.keys()][i] ?? null,
    get length() { return kept.size; },
  });
});
afterEach(() => { useAccount.setState({ id: null }); vi.unstubAllGlobals(); });

test("races earn weekly points up to the cap they share with battles, within what the server allows", () => {
  expect([1, 2, 3, 4, 5].map((p) => racePoints(p, 0))).toEqual([3, 2, 1, 0, 0]);
  let s = freshLeague(T);
  for (let i = 1; i <= BATTLE_CAP + 5; i++) {
    s = addRace(s, 1, 2, T);
    // The check in dojo_league_sync (migration 0031).
    expect(s.points).toBeLessThanOrEqual(s.battles * 9 + Math.floor(s.battles / 5) * 15);
  }
  expect([s.battles, s.points]).toEqual([BATTLE_CAP, BATTLE_CAP * 9]);
  expect(packsFor(s.points)).toBe(3);
});
test("a race win is never worth more than its share of a clean cup", () => {
  for (const [cup, m] of Object.values(CUP_MULT).entries()) expect(racePoints(1, cup)).toBeLessThanOrEqual(WIN_PTS * m + (CUP_BONUS * m) / 3);
});
test("a race is written down once, for its driver only, and pays XP, closeness and points", () => {
  useAccount.setState({ id: "racer" });
  const { recordRace } = useDojoCareer.getState();
  expect(recordRace({ at: T, fini: PIP, track: "cove", cup: 1, place: 1, time: 55 })).toBe(6);
  expect(recordRace({ at: T + 1, fini: PIP, track: "cove", cup: 0, place: 5, time: 70 })).toBe(0);
  const s = useDojoCareer.getState();
  expect([s.xpByToken, s.bonds]).toEqual([{ [PIP]: 40 }, { [PIP]: 2 }]);
  expect(s.races.map((r) => r.place)).toEqual([5, 1]);
  expect([s.league!.battles, s.league!.points, s.matchesWon]).toEqual([2, 6, 0]);
});
test("finds every driver the player has raced, and nobody else's", () => {
  const book = JSON.stringify({ best: 60, place: 2, races: 1, wins: 0 });
  for (const k of [recordKey("me", 1), recordKey("me", 2), recordKey("you", 3), "fini.other"]) kept.set(k, book);
  expect(careers("me")).toHaveLength(2);
});

const run = (h: Home, ...acts: Act[]) => acts.reduce((x, a) => apply(x, deed(a, T)).home, h);
const race: Act = { do: "race", fini: PIP };
test("gear lasts ten races, and taking it off doesn't make it new again", () => {
  let h = run(newHome(), race, { do: "gear", list: ["starboots", "starboots"] }, { do: "wear", fini: PIP, gear: "starboots" });
  expect(h.worn).toEqual({});
  h = run(h, ...Array(GEAR_RACES - 1).fill(race), { do: "wear", fini: PIP, gear: null }, { do: "wear", fini: PIP, gear: "starboots" });
  expect([h.wearing[PIP], h.worn.starboots]).toEqual(["starboots", GEAR_RACES - 1]);
  expect(cleanHome(JSON.parse(JSON.stringify(h))).worn).toEqual(h.worn);
  h = run(h, race);
  expect([h.wearing, h.worn, h.gear.starboots]).toEqual([{}, {}, 1]);
});
test("a battle cup uses gear up, and the next piece is new", () => {
  const h = run(newHome(), { do: "gear", list: ["teacosy"] }, { do: "wear", fini: PIP, gear: "teacosy" }, race, { do: "use", finis: [PIP] });
  expect([h.wearing, h.worn]).toEqual([{}, {}]);
});
