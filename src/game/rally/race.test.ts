import { describe, it, expect } from "vitest";
import { award, finish, newRace, step, type Race } from "./race";
import { bend, pods, ramp, stars, road, length, elevation } from "./course";

function drive(r: Race, frames = 1, drift = false, drop = false) {
  for (let i = 0; i < frames; i++) step(r, { gas: true, steer: 0, drift, drop }, 1 / 90);
}
function approach(r: Race, [distance, lane]: number[]) {
  Object.assign(r.cars[0], { distance: distance - 0.1, lane, speed: 26 });
}

describe("Acornwood Circuit", () => {
  it("keeps both edges of the hill continuous across the lap seam", () => {
    for (const lane of [-7.3, 0, 7.3]) {
      expect(road(0, lane)).toEqual(road(length, lane));
      let maxGrade = 0;
      for (let i = 0; i < length; i++) {
        const p = road(i, lane);
        expect(p.y).toBe(elevation(p.x));
        // One metre on the centre line covers a longer distance on the outside of a bend.
        const next = road(i + 1, lane);
        const run = Math.hypot(next.x - p.x, next.z - p.z);
        maxGrade = Math.max(maxGrade, Math.abs(p.y - next.y) / run);
      }
      expect(maxGrade).toBeLessThan(0.2);
    }
  });
  it("finishes reproducibly, then freezes the standings", () => {
    const a = newRace(),
      b = newRace();
    drive(a, 12000);
    expect(a.finished).toBe(true);
    expect(a.lap).toBe(3);
    drive(b, 13000);
    expect(a).toEqual(b);
  });
  it("orders a photo finish by crossing time", () => {
    const r = newRace();
    for (const [i, car] of r.cars.entries())
      Object.assign(car, { distance: finish - (i === 1 ? 0.04 : i === 0 ? 0.1 : 0.18), speed: 25 });
    drive(r);
    expect(r.place).toBe(2);
    expect(r.elapsed).toBeLessThan(1 / 90);
  });
  it("charges on a bend and spends charge on release", () => {
    const r = newRace();
    const corner = Array.from({ length: 500 }, (_, i) => i).find((d) => Math.abs(bend(d)) > 0.02)!;
    approach(r, [corner, 0]);
    drive(r, 60, true);
    expect(r.charge).toBeGreaterThan(0.42);
    drive(r);
    expect(r.charge).toBe(0);
    expect(r.boost).toBeGreaterThan(0);
  });
  it("requires sustained close following for slipstream", () => {
    const r = newRace();
    r.elapsed = 3;
    // Keep the lead kart in lane for the full draft instead of chasing the first trail.
    r.readyAt.fill(Infinity);
    Object.assign(r.cars[0], { lane: -4, speed: 22 });
    Object.assign(r.cars[1], { lane: -4, speed: 22, distance: 9 });
    drive(r, 25);
    expect(r.draft).toBeGreaterThan(0);
    drive(r, 40);
    expect(r.message).toBe("Slipstream boost!");
    expect(r.boost).toBeGreaterThan(1);
  });
  it("grants turbo for three stars and on landing", () => {
    const r = newRace();
    for (const star of stars.slice(0, 3)) {
      approach(r, star);
      drive(r);
    }
    expect(r.cars[0].chain).toBe(0);
    expect(r.boost).toBeCloseTo(0.7);
    approach(r, [ramp, 0]);
    drive(r);
    expect(r.cars[0].air).toBeGreaterThan(0);
    drive(r, 121);
    expect(r.message).toBe("Landing boost!");
  });
  it.each(["Honey", "Puff"] as const)("picks up a pod, drops %s and affects a rival once", (kind) => {
    const r = newRace();
    approach(r, pods[0]);
    drive(r);
    expect(r.cars[0].held).toBeTruthy();
    drive(r, 51); // Wait for the item reveal.
    r.cars[0].held = kind;
    r.cars[0].uses = 1;
    drive(r, 1, false, true);
    expect(r.cars[0].held).toBeNull();
    const trap = r.traps[0];
    Object.assign(r.cars[0], { distance: trap.distance, speed: 0 });
    drive(r);
    expect(r.cars[0].slow + r.cars[0].air).toBe(0);
    Object.assign(r.cars[1], { distance: trap.distance, lane: trap.lane });
    drive(r, 2);
    expect(r.cars[1].slow + r.cars[1].air).toBeGreaterThan(0);
    expect(r.traps).toHaveLength(0);
  });
  it("keeps a driver's fastest time independently of best place", () => {
    const r = newRace();
    r.elapsed = 54;
    r.place = 3;
    const first = award(null, r);
    r.elapsed = 55;
    r.place = 1;
    expect(award(first, r)).toEqual({ best: 54, place: 1, races: 2, wins: 1, board: 54 });
  });
});

describe("Shared pickups", () => {
  it("awards the same turbo to every kart", () => {
    for (let i = 0; i < 5; i++) {
      const r = newRace();
      const c = r.cars[i];
      for (const [distance, lane] of stars.slice(0, 3)) {
        Object.assign(c, { distance: distance - 0.05, lane, speed: 24 });
        drive(r);
      }
      expect(c.coins).toBe(3);
      expect(c.chain).toBe(0);
      expect(i ? c.turbo : r.boost).toBeCloseTo(0.7);
    }
  });
  it("gives the first crossing priority even if the player is processed first", () => {
    const r = newRace(),
      [s, lane] = stars[0];
    Object.assign(r.cars[0], { distance: s - 0.15, lane, speed: 21 });
    Object.assign(r.cars[2], { distance: s - 0.03, lane, speed: 21 });
    drive(r);
    expect(r.cars[2].coins).toBe(1);
    expect(r.cars[0].coins).toBe(0);
    drive(r, 90);
    const before = r.cars[0].coins;
    approach(r, stars[0]);
    drive(r);
    expect(r.cars[0].coins).toBe(before + 1);
  });
  it("removes a pod picked up by a rival until it respawns", () => {
    const r = newRace(),
      [s, lane] = pods[0];
    Object.assign(r.cars[1], { distance: s - 0.05, lane, speed: 24 });
    drive(r);
    expect(r.cars[1].held).toBeTruthy();
    approach(r, pods[0]);
    drive(r);
    expect(r.cars[0].held).toBeNull();
    drive(r, 104);
    approach(r, pods[0]);
    drive(r);
    expect(r.cars[0].held).toBeTruthy();
  });
  it("lets all practice drivers collect stars and pods while racing", () => {
    const r = newRace(100);
    drive(r, 5200);
    for (const c of r.cars.slice(1)) {
      expect(c.coins).toBeGreaterThan(3);
      expect(c.pods).toBeGreaterThan(0);
    }
  });
});
