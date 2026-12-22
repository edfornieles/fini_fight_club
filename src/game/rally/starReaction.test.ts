import { expect, it } from "vitest";
import { newRace } from "./race";
import { starReaction } from "./starReaction";
import { itemLook } from "./items";
import { courses } from "./course";

it("startles for any approaching kart, never for a miss or an unavailable star", () => {
  for (const track of ["wood", "cove"] as const) {
    const r = newRace(3, 0, track);
    const [at, lane] = courses[track].pickups[0];
    for (const c of r.cars) {
      Object.assign(c, { distance: at - 10, lane, speed: 20 });
      expect(starReaction(r, 0)).toBe("gasp");
      c.distance = at - 4;
      expect(starReaction(r, 0)).toBe("scream");
      c.lane += 1.7;
      expect(starReaction(r, 0)).toBe("calm");
      c.lane = lane;
      r.readyAt[0] = 1;
      expect(starReaction(r, 0)).toBe("calm");
      r.readyAt[0] = 0;
      c.distance = at + 1;
      expect(starReaction(r, 0)).toBe("calm");
    }
  }
});
it("reserves screams for one star in five and changes which ones on each lap", () => {
  const r = newRace(1);
  for (const lap of [1, 2, 3]) {
    r.lap = lap;
    const reactions = courses.wood.pickups.slice(0, 5).map(([at, lane], i) => {
      Object.assign(r.cars[0], { lane, distance: at - 3, speed: 26 });
      return starReaction(r, i);
    });
    expect(reactions.filter((v) => v === "scream")).toHaveLength(1);
    expect(reactions.filter((v) => v === "gasp")).toHaveLength(4);
  }
});
it("only reskins the rolling shots at the beach", () => {
  for (const kind of ["Acorn", "Oak"] as const) {
    expect(itemLook(kind, "cove").ball).toBe(true);
    expect(itemLook(kind, "wood").name).toBe(kind);
  }
  expect(itemLook("Pearl", "cove")).toEqual(itemLook("Pearl", "wood"));
});
