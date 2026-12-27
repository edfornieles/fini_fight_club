import { expect, it } from "vitest";
import { blend, DAY_PARTS, guessSpot, partAt, sunAt } from "./dayparts";

const leeds = { lat: 53.8, lng: -1.55 }, at = (t: string, spot = leeds) => partAt(new Date(t), spot);

it("follows the real sun, not the clock", () => {
  // Leeds, 27 December: the sun is up from about 8:24 to 15:51.
  expect(["05:00", "08:20", "10:00", "12:30", "15:20", "16:15", "19:00", "23:30"].map((h) => at(`2026-12-27T${h}:00Z`))).toEqual(["night", "first", "morning", "day", "golden", "dusk", "evening", "night"]);
  // 21 June: from about 4:34 to 21:40, an hour behind that in UTC.
  expect(["01:00", "03:30", "07:00", "15:00", "20:15", "21:15"].map((h) => at(`2026-06-21T${h}:00Z`))).toEqual(["night", "first", "morning", "day", "golden", "dusk"]);
  // The same moment is a different part of the day somewhere else.
  expect(at("2026-12-27T12:30:00Z", { lat: 35.7, lng: 139.7 })).toBe("evening");
});
it("puts sunrise and sunset where the almanac does", () => {
  for (const t of ["2026-12-27T08:24:00Z", "2026-12-27T15:51:00Z", "2026-06-21T03:34:00Z", "2026-06-21T20:40:00Z"]) expect(Math.abs(sunAt(new Date(t), leeds).height + 0.83)).toBeLessThan(0.5);
});
it("goes round in order, every day, wherever you live", () => {
  for (const lat of [-34, 0, 40, 53.8]) for (const month of ["01", "04", "07", "10"]) {
    let was = partAt(new Date(`2026-${month}-10T00:00:00Z`), { lat, lng: 0 });
    for (let m = 5; m <= 1440; m += 5) {
      const now = partAt(new Date(Date.parse(`2026-${month}-10T00:00:00Z`) + m * 60_000), { lat, lng: 0 });
      if (now !== was) expect((DAY_PARTS.indexOf(now) - DAY_PARTS.indexOf(was) + 7) % 7).toBeLessThanOrEqual(2); // short evenings may be skipped
      was = now;
    }
  }
});
it("guesses a sensible place from the clock's zone", () => {
  expect(guessSpot(new Date(), "Europe/London").lat).toBe(50);
  expect(guessSpot(new Date(), "Australia/Sydney").lat).toBeLessThan(0);
});
it("mixes colours, numbers and lists", () => {
  const t = { c: "#000000", n: 0, l: [0, "#ff0000"] };
  expect(blend({ day: t, dusk: { c: "#ffffff", n: 10, l: [10, "#ff0000"] }, night: t }, "morning")).toEqual({ c: "#333333", n: 2, l: [2, "#ff0000"] });
});
