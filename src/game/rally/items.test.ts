import { describe, it, expect } from "vitest";
import { items, useItem, tickItems, type Item } from "./items";
import { newRace, launch, step } from "./race";

const dt = 1 / 90;
const gas = { gas: true, steer: 0, drift: false };
function grid(kind: Item) {
  const race = newRace();
  Object.assign(race.cars[0], { held: kind, uses: items[kind][2] });
  return race;
}
describe("Starting grid", () => {
  it("waits for throttle, then coasts after release", () => {
    const r = newRace();
    for (let i = 0; i < 90; i++) step(r, { ...gas, gas: false }, dt);
    expect(r.cars[0].distance).toBe(0);
    for (let i = 0; i < 90; i++) step(r, gas, dt);
    const speed = r.cars[0].speed;
    step(r, { ...gas, gas: false }, dt);
    expect(r.cars[0].speed).toBeGreaterThan(0);
    expect(r.cars[0].speed).toBeLessThan(speed);
  });
  it("rewards timing and recovers from an early start", () => {
    const distances = [2.3, 0.5, 0, 1.1, 1.8].map((t) => {
      const r = newRace();
      launch(r, t);
      for (let i = 0; i < 75; i++) step(r, gas, dt);
      return r.cars[0].distance;
    });
    expect(distances[0]).toBeGreaterThan(0);
    for (let i = 1; i < distances.length; i++) expect(distances[i]).toBeGreaterThan(distances[i - 1]);
  });
});
describe("Race items", () => {
  it.each(Object.keys(items) as Item[])("can play and exhaust %s", (kind) => {
    const r = grid(kind);
    for (let n = 0; n < items[kind][2]; n++) {
      expect(useItem(r, 0)).toBeTruthy();
      tickItems(r, 0.22);
      r.cars[0].delay = 0;
    }
    for (let i = 0; i < 410; i++) tickItems(r, dt);
    expect(r.cars[0].held).toBeNull();
    expect(r.cars[0].shield).toBe(0);
    expect(r.cars[0].pilot).toBe(0);
  });
  it("lets a well-timed bell counter a chase", () => {
    const r = grid("Wisp");
    useItem(r, 0);
    const i = r.shots[0].target;
    expect(i).toBeGreaterThan(0);
    r.cars[i].held = "Shellbell";
    useItem(r, i);
    tickItems(r, dt);
    expect(r.shots).toHaveLength(0);
    expect(r.cars[i].slow).toBe(0);
  });
  it("transfers remaining charges when borrowing an item", () => {
    const r = grid("Veil");
    Object.assign(r.cars[2], { held: "Oak", uses: 2 });
    useItem(r, 0);
    expect(r.cars[0]).toMatchObject({ held: "Oak", uses: 2 });
    expect(r.cars[2].held).toBeNull();
  });
  it("never hits the owner and only damages one target per acorn", () => {
    const r = grid("Acorn");
    r.cars[1].lane = 0;
    useItem(r, 0);
    for (let i = 0; i < 15; i++) tickItems(r, dt);
    expect(r.cars[0].slow).toBe(0);
    expect(r.cars[1].slow).toBeGreaterThan(0);
    expect(r.shots).toHaveLength(0);
  });
});
