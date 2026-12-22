import { expect, it } from "vitest";
import { phaseForHour } from "./daylight";

it("maps local hours to a sky", () => {
  expect([3, 6, 7, 12, 17, 19, 20, 23].map(phaseForHour)).toEqual([
    "night", "dusk", "day", "day", "dusk", "dusk", "night", "night",
  ]);
});
