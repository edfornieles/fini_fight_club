import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { newSpecials } from "../../game/run/newSpecials";
import { lookAgainIn, stillHere, type Visitor } from "../../state/visitors";
import { lastDay, left } from "../../state/visitorWords";
import { filmFor } from "./HomeSpecial";

const marxiboo: Visitor = { token: 11818, opens: "2026-12-29T09:00:00+00:00", closes: "2027-02-01T00:00:00+00:00", here: true };
const at = (s: string) => Date.parse(s), end = at(marxiboo.closes);

it("says when the month ends", () => {
  expect(lastDay(marxiboo)).toBe("31 January");
  expect(left(marxiboo, at("2027-01-01T00:00:00Z"))).toBe("31 days left");
  expect(left(marxiboo, at("2027-01-31T14:00:00Z"))).toBe("10 hours left");
});
it("looks again as the month ends, and every hour until then", () => {
  expect(lookAgainIn([marxiboo], end - 40 * 86_400_000)).toBe(3_600_000);
  expect(lookAgainIn([marxiboo], end - 60_000)).toBe(61_000);
  expect(lookAgainIn([marxiboo], end + 5)).toBe(60_000);
  expect(lookAgainIn([])).toBe(3_600_000);
});
it("lets nobody stay past their month when the database doesn't answer", () => {
  expect(stillHere([marxiboo], end - 1)[0].here).toBe(true);
  expect(stillHere([marxiboo], end)[0].here).toBe(false);
});
it("has a film and a still for every new special", () => {
  for (const { tokenId } of newSpecials) {
    const film = filmFor(tokenId)!;
    expect(film?.shows, `${tokenId} has no film`).toBeTruthy();
    for (const f of ["wide.mp4", "wide.webp", "tall.mp4", "tall.webp"]) expect(existsSync(`public${film.at}${f}`), `${tokenId}/${f}`).toBe(true);
  }
});
