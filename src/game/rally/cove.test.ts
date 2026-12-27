import { it, expect } from "vitest";
import { courses, length, tidePads } from "./course";
import { newRace, step } from "./race";
import { settle, trackBook, cupSlot } from "./career";

const input = { gas: true, steer: 0, drift: false };
it("closes both banked road edges and keeps the map inside its viewport", () => {
  const { road } = courses.cove;
  for (const lane of [-7, 0, 7]) expect(road(0, lane)).toEqual(road(length, lane));
  let bank = 0;
  for (let s = 0; s < length; s++) {
    const p = road(s);
    bank = Math.max(bank, Math.abs(p.bank));
    expect(p.x >= -170 && p.x <= 10 && p.z <= 90 && p.z >= -115).toBe(true);
    expect(Math.abs(p.bank - road(s + 1).bank)).toBeLessThan(0.05);
  }
  expect(bank).toBeGreaterThan(0.15);
});
it("gives the same tide boost to each kart on the painted lane only", () => {
  for (const { at, lane } of tidePads) {
    for (const index of [0, 1]) {
      for (const onPad of [true, false]) {
        const race = newRace(2, 0, "cove"),
          kart = race.cars[index];
        Object.assign(kart, { distance: at - 0.06, lane: onPad ? lane : 0, speed: 24 });
        step(race, input, 1 / 90);
        expect(index ? kart.turbo : race.boost).toBe(onPad ? 1.1 : 0);
      }
    }
  }
});
it("keeps legacy Acornwood times separate from Coral Cove and shares driver progression", () => {
  const legacy = { best: 56, races: 4, wins: 1, place: 1 };
  expect(trackBook(legacy, "cove")).toBeNull();
  const race = newRace(123, 0, "cove");
  race.finished = true;
  race.place = 3;
  race.cars[0].finishTime = race.elapsed = 60;
  const { book, amount } = settle(
    legacy,
    race,
    [
      [0, 0, 0, 0],
      [60, length * 3, 0, 0],
    ],
    1,
  );
  expect(amount).toBe(35); // third 10, first podium 25
  expect(book.races).toBe(5);
  expect(trackBook(book, "wood")).toEqual(legacy);
  expect(trackBook(book, "cove")).toEqual({ best: 60, races: 1, wins: 0, place: 3, board: 60 });
  expect(book.cups?.[cupSlot("wood", 0)]).toBeUndefined();
  expect(book.cups?.[cupSlot("cove", 0)].seed).toBe(123);
  expect(settle(book, race, [], 1).amount).toBe(10);
});
