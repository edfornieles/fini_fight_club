/**
 * A race against a friend who is there now. Each phone drives its own kart and hears where the other one is a few
 * times a second. Whatever a friend throws is thrown again on your phone, and only your phone decides if it hit you,
 * so nobody is bumped by something they never saw.
 */
import { numberFrom } from "../../live/room";
import { roster } from "../run/roster";
import { finish, newRace, type Race } from "./race";
import { items, useItem, type Item } from "./items";
import type { Track } from "./course";

/** Where a kart was `t` seconds into the race. */
export type Spot = { t: number; distance: number; speed: number; lane: number; slide: number; air: number; high: boolean; held: Item | null; uses: number; turbo: number; slow: number; shield: number; phase: number; tiny: number };
/** Something thrown, dropped or set off. Numbered, so each counts once. */
export type Use = { n: number; kind: Item; lane: number; distance: number };
export type RacePlay = {
  driver: number;
  ready: boolean;
  at?: Spot;
  /** The last few, in case a message goes missing. */
  uses: Use[];
  /** Their time in seconds. 0 is out of the race. */
  done?: number;
};
/** How often a phone says where its kart is, in seconds. */
export const TELL = 0.2;
export const freshRace = (driver: number): RacePlay => ({ driver, ready: false, uses: [] });
const KEPT = 5;

const sane = (n: unknown, most: number) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= most;
const isItem = (x: unknown): x is Item => typeof x === "string" && Object.hasOwn(items, x);
function isSpot(s: Spot) {
  return (
    !!s && sane(s.distance, finish + 500) && s.distance >= 0 && sane(s.lane, 12) && sane(s.speed, 90) && sane(s.slide, 60) &&
    [s.t, s.air, s.uses, s.turbo, s.slow, s.shield, s.phase, s.tiny].every((n) => sane(n, 3600) && n >= 0) && (s.held === null || isItem(s.held))
  );
}
export function isRacePlay(x: unknown): x is RacePlay {
  const p = x as RacePlay;
  return (
    !!p && roster.some((f) => f.tokenId === p.driver) && typeof p.ready === "boolean" && (p.at === undefined || isSpot(p.at)) &&
    Array.isArray(p.uses) && p.uses.length <= KEPT && p.uses.every((u) => !!u && Number.isInteger(u.n) && isItem(u.kind) && sane(u.lane, 12) && sane(u.distance, finish + 500)) &&
    (p.done === undefined || (sane(p.done, 3600) && p.done >= 0))
  );
}

/** Which course, the same for both, and a different one each time. */
export const duelTrack = (code: string, round: number): Track => (["wood", "cove", "star"] as const)[(numberFrom(code) + round) % 3];

/** Two karts side by side. */
export function newDuel(seed: number, track: Track, first: boolean): Race {
  const race = newRace(seed, 0, track);
  race.cars = race.cars.slice(0, 2);
  race.cars[0].lane = first ? -1.6 : 1.6;
  Object.assign(race.cars[1], { lane: first ? 1.6 : -1.6, distance: 0 });
  race.place = 2;
  race.friend = { spot: null, heard: 0, used: [] };
  return race;
}

export function tellSpot(r: Race): Spot {
  const c = r.cars[0], near = (n: number) => Math.round(n * 100) / 100;
  return {
    t: near(r.elapsed), distance: near(c.distance), speed: near(c.speed), lane: near(c.lane), slide: near(c.slide), air: near(c.air), high: c.soaring, held: c.held, uses: c.uses,
    turbo: near(r.boost), slow: near(c.slow), shield: near(c.shield), phase: near(c.phase), tiny: near(c.tiny),
  };
}
export const tellUses = (r: Race) => r.friend!.used.slice(-KEPT);

/** Takes in what the friend's phone last said. */
export function hearFriend(r: Race, { at, uses, done }: RacePlay) {
  const f = r.friend!, c = r.cars[1];
  if (at && at.t > (f.spot?.t ?? -1)) {
    f.spot = at;
    const { slide, air, held, turbo, slow, shield, phase, tiny } = at;
    Object.assign(c, { slide, air, held, turbo, slow, shield, phase, tiny, uses: at.uses, soaring: at.high, steerYaw: slide * 0.015 });
  }
  for (const u of uses) {
    if (u.n <= f.heard) continue;
    f.heard = u.n;
    const { lane, distance, held, uses: left, window } = c;
    Object.assign(c, { lane: u.lane, distance: u.distance, held: u.kind, uses: 1, delay: 0, roulette: 0, window: 0 });
    useItem(r, 1);
    Object.assign(c, { lane, distance, window, ...(u.kind === "Veil" ? {} : { held, uses: left }) });
  }
  if (done) c.finishTime = done;
}

/** Whoever took less time. Each phone counts its own seconds from its own start, so a slow connection costs nobody. */
export function duelWinner(mine: number, theirs: number): "you" | "them" | "draw" {
  if (!mine || !theirs) return mine ? "you" : theirs ? "them" : "draw";
  return mine === theirs ? "draw" : mine < theirs ? "you" : "them";
}
