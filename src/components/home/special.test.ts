import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { newSpecials } from "../../game/run/newSpecials";
import { lookAgainIn, stillHere, type Visitor } from "../../state/visitors";
import { lastDay, left } from "../../state/visitorWords";
import { FILMS } from "./HomeSpecial";

const marxboo: Visitor = { token: 11818, opens: "2026-12-29T09:00:00+00:00", closes: "2027-02-01T00:00:00+00:00", here: true };
const at = (s: string) => Date.parse(s), end = at(marxboo.closes);

it("says when the month ends", () => {
  expect(lastDay(marxboo)).toBe("31 January");
  expect(left(marxboo, at("2027-01-01T00:00:00Z"))).toBe("31 days left");
  expect(left(marxboo, at("2027-01-31T14:00:00Z"))).toBe("10 hours left");
});
it("looks again as the month ends, and every hour until then", () => {
  expect(lookAgainIn([marxboo], end - 40 * 86_400_000)).toBe(3_600_000);
  expect(lookAgainIn([marxboo], end - 60_000)).toBe(61_000);
  expect(lookAgainIn([marxboo], end + 5)).toBe(60_000);
  expect(lookAgainIn([])).toBe(3_600_000);
});
it("lets nobody stay past their month when the database doesn't answer", () => {
  expect(stillHere([marxboo], end - 1)[0].here).toBe(true);
  expect(stillHere([marxboo], end)[0].here).toBe(false);
});
it("has a film and a still for every new special", () => {
  for (const { tokenId } of newSpecials) {
    expect(FILMS[tokenId], `${tokenId} has no film`).toBeTruthy();
    for (const f of ["wide.mp4", "wide.webp", "tall.mp4", "tall.webp"]) expect(existsSync(`public/specials/${tokenId}/${f}`), `${tokenId}/${f}`).toBe(true);
  }
});
