import { duelTrack, duelWinner, freshRace, hearFriend, isRacePlay, newDuel, tellSpot, tellUses, TELL, type RacePlay } from "./duel";
import { roster } from "../run/roster";
import { courses } from "./course";
import { step, type Race } from "./race";

const id = roster[0].tokenId;
const STEP = 1 / 90;
/** Drives down the middle of the road and uses whatever it picks up. */
const drive = (r: Race, slow = false) => step(r, { gas: !slow || r.elapsed % 1 < 0.8, drift: false, steer: Math.max(-1, Math.min(1, -r.cars[0].lane / 2 + courses[r.track].bend(r.cars[0].distance + 6) * 20)), drop: !!r.cars[0].held && !r.cars[0].roulette }, STEP);

/** Two phones, each with its own race, and messages that take a moment and sometimes never arrive. */
function race(late: number, lost: number) {
  const phones = [true, false].map((first) => ({ r: newDuel(77, "wood", first), post: [] as { at: number; play: RacePlay }[], done: undefined as number | undefined, gap: 0 }));
  let told = 0, sent = 0;
  for (let t = 0; t < 240 && phones.some((p) => p.done === undefined); t += STEP) {
    phones.forEach((p, i) => {
      const other = phones[1 - i];
      for (const m of p.post.filter((m) => m.at <= t)) hearFriend(p.r, m.play);
      p.post = p.post.filter((m) => m.at > t);
      if (p.done === undefined) {
        drive(p.r, i === 1);
        if (p.r.finished) p.done = p.r.elapsed;
        else if (other.done === undefined && t > 5) p.gap = Math.max(p.gap, Math.abs(p.r.cars[1].distance - other.r.cars[0].distance));
      }
    });
    if (t - told < TELL) continue;
    told = t;
    phones.forEach((p, i) => {
      if (sent++ % 10 < lost) return;
      phones[1 - i].post.push({ at: t + late, play: structuredClone({ driver: id, ready: true, at: tellSpot(p.r), uses: tellUses(p.r), done: p.done }) });
    });
  }
  return phones;
}

describe("a race against a friend", () => {
  it.each([[0.05, 0], [0.3, 2]])("shows each where the other is, %s s late with %s in ten messages lost", (late, lost) => {
    const [a, b] = race(late, lost);
    expect(a.done).toBeGreaterThan(20);
    expect(b.done).toBeGreaterThan(a.done!);
    // Never more than a moment's drive out of place.
    expect(Math.max(a.gap, b.gap)).toBeLessThan(late > 0.1 ? 30 : 12);
    expect([duelWinner(a.done!, b.done!), duelWinner(b.done!, a.done!)]).toEqual(["you", "them"]);
    // Everything thrown was seen, once each.
    expect(a.r.friend!.used.length + b.r.friend!.used.length).toBeGreaterThan(0);
    expect(b.r.friend!.heard).toBeLessThanOrEqual(a.r.friend!.used.length);
  });
  it("throws a thing once, however often it is heard", () => {
    const r = newDuel(5, "wood", true), play: RacePlay = { ...freshRace(id), ready: true, uses: [{ n: 1, kind: "Veil", lane: 1, distance: 3 }] };
    hearFriend(r, play);
    const after = JSON.stringify([r.traps, r.shots, r.cars[1].phase]);
    hearFriend(r, play);
    expect(JSON.stringify([r.traps, r.shots, r.cars[1].phase])).toBe(after);
    expect(r.friend!.heard).toBe(1);
  });
  it("counts somebody who gave up as behind anyone who finished", () => {
    expect([duelWinner(80, 0), duelWinner(0, 80), duelWinner(0, 0), duelWinner(70.5, 70.5)]).toEqual(["you", "them", "draw", "draw"]);
  });
  it("goes round all three courses", () => {
    expect(new Set([1, 2, 3].map((n) => duelTrack("abc", n))).size).toBe(3);
  });
  it("looks at what arrives before using it", () => {
    const ok = { ...freshRace(id), at: tellSpot(newDuel(1, "star", false)) };
    expect(isRacePlay(ok)).toBe(true);
    for (const bad of [null, {}, { ...ok, driver: -1 }, { ...ok, at: { ...ok.at, distance: 1e9 } }, { ...ok, at: { ...ok.at, speed: NaN } }, { ...ok, uses: [{ n: 1, kind: "constructor", lane: 0, distance: 0 }] }, { ...ok, done: -3 }])
      expect(isRacePlay(bad)).toBe(false);
  });
});
