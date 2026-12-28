import { expect, it } from "vitest";
import { SPORTS } from "../three/football/sports";
import { SOULS, under } from "./souls";

it("has the town's own sky behind the weather, and leaves the rest alone", () => {
  const weather = SOULS.find((s) => s.id === "weather")!, sea = SOULS.find((s) => s.id === "sea")!;
  expect(under(weather, "clear-night").sky).not.toEqual(weather.sky);
  expect(under(weather, "clear")).toBe(weather);
  expect(under(weather)).toBe(weather);
  expect(under(sea, "clear-night")).toBe(sea);
});
it("plays each sport on its own ground", () => {
  const team = SOULS.find((s) => s.id === "sports")!;
  expect(new Set(SPORTS.map((s) => under(team, undefined, s).sky.join())).size).toBe(SPORTS.length);
});
