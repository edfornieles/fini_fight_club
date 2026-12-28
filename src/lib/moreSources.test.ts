import { describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript, as Vercel runs it
import { companies, prices } from "../../api/company.js";
import { against } from "./form";
import { MOOD_SOURCES } from "./moodSources";
import { bigDayReading, daysTo, groundReading, kpOf, lightsReading, moneyDay, moonAt, moonReading, near, priceReading, quakesOf, seaReading, toFull, wonderReading, type Quake } from "./moreSources";
import { tooHeavy } from "./tooHeavy";

const DAY = 864e5, NOW = Date.UTC(2026, 11, 27, 22);

describe("the Moon", () => {
  it("is full and new when the almanac says so", () => {
    // Known full moons and new moons.
    for (const full of ["2024-01-25T17:54Z", "2025-03-14T06:55Z", "2026-03-03T11:38Z"]) expect(moonAt(Date.parse(full)).lit, full).toBeGreaterThan(0.99);
    for (const dark of ["2024-04-08T18:21Z", "2025-03-29T10:58Z", "2026-08-12T17:37Z"]) expect(moonAt(Date.parse(dark)).lit, dark).toBeLessThan(0.01);
    expect(moonAt(Date.parse("2026-03-03T11:38Z") - 5 * DAY).growing).toBe(true);
    expect(moonAt(Date.parse("2026-03-03T11:38Z") + 5 * DAY).growing).toBe(false);
    expect(toFull(Date.parse("2026-03-03T11:38Z") - 4 * DAY)).toBeCloseTo(4, 0);
  });
  it("gives nobody an advantage over a month", () => {
    const month = Array.from({ length: 295 }, (_, i) => moonReading(NOW + i * DAY / 10).form!);
    expect(Math.abs(month.reduce((a, b) => a + b, 0) / month.length)).toBeLessThan(0.08);
  });
});

describe("prices", () => {
  it("finds each company once, where it is at home, by the name people use", () => {
    const q = (symbol: string, longname: string, exchDisp: string, quoteType = "EQUITY") => ({ symbol, longname, exchDisp, quoteType });
    expect(companies([q("NTDOY", "Nintendo Co., Ltd.", "OTC Markets"), q("7974.T", "Nintendo Co., Ltd.", "Tokyo Stock Exchange"), q("NTO.F", "Nintendo Co., Ltd.", "Frankfurt"), q("NIN", "Nintendo Fund", "NYSE", "ETF"), q("X", "Bitcoin Group", "XETRA")]))
      .toEqual([{ symbol: "7974.T", name: "Nintendo", where: "Tokyo Stock Exchange" }]);
  });
  it("knows the garden's eight kinds of day", () => {
    const flat = [100, 100, 100, 100, 100];
    expect(moneyDay([...flat, 105], false)).toBe("bigup");
    expect(moneyDay([...flat, 95], false)).toBe("bigdown");
    expect(moneyDay([...flat, 101], false)).toBe("up");
    expect(moneyDay([...flat, 99], false)).toBe("down");
    expect(moneyDay([...flat, 100.1], false)).toBe("level");
    expect(moneyDay([104, 103, 102, 101, 102], false)).toBe("rebound");
    expect(moneyDay([100, 102.6, 100, 102.6, 100, 102.6], false)).toBe("swing");
    expect(moneyDay([...flat, 105], true)).toBe("shut");
    expect(moneyDay([...flat, 105], false, 2)).toBe("up"); // a coin has to jump further
  });
  it("says what moved and never what anybody should do", () => {
    const at = [5, 4, 3, 2, 1, 0].map((d) => NOW - d * DAY), r = priceReading("Nintendo", [100, 101, 100, 101, 100, 104], at, false, 1, NOW);
    expect(r.now).toBe("Nintendo went up 4.0% today.");
    expect(r.form).toBe(1);
    expect(r.diary).toHaveLength(5);
    expect(priceReading("Nintendo", [100, 101, 100, 101, 100, 104], at.map((a) => a - 2 * DAY), true, 1, NOW)).toMatchObject({ pose: "shut", form: 0, now: "Nintendo went up 4.0% on Friday." });
  });
  it("reads shares and turns away everything else", () => {
    const raw = (type: string) => ({ chart: { result: [{ meta: { instrumentType: type, shortName: "X", regularMarketTime: NOW / 1000, gmtoffset: 0 }, timestamp: [1, 2, 3], indicators: { quote: [{ close: [1, null, 3] }] } }] } });
    expect(prices(raw("EQUITY"), NOW)).toMatchObject({ closes: [1, 3], shut: false });
    expect(prices(raw("EQUITY"), NOW + DAY)!.shut).toBe(true);
    expect(prices(raw("CRYPTOCURRENCY"), NOW)).toBeNull();
  });
});

describe("the sky, the sea and the ground", () => {
  it("reads both shapes the northern lights come in", () => {
    const objects = [{ time_tag: "2026-12-27T18:00:00", Kp: 5.33 }], rows = [["time_tag", "Kp"], ["2026-12-27 18:00:00.000", "5.33"]];
    expect(kpOf(objects)).toEqual(kpOf(rows));
    expect(lightsReading(kpOf(objects), NOW)).toMatchObject({ kind: "storm", mood: "happy" });
    expect(lightsReading([], NOW).headline).toMatch(/^Couldn't/);
  });
  const quake = (d: number, size = 5, bad = false): Quake => ({ at: NOW - d * DAY, size, where: "Ambon, Indonesia", lat: 0, lng: 0, bad });
  it("counts earthquakes against their own week, and never jokes about a terrible one", () => {
    const week = [1, 2, 3, 4, 5, 6].flatMap((d) => Array.from({ length: 9 + (d % 3) }, () => quake(d + 0.5)));
    expect(groundReading([...week, ...Array.from({ length: 20 }, () => quake(0.5))], NOW)).toMatchObject({ kind: "restless", form: -1 });
    expect(groundReading([...week, quake(0.5)], NOW)).toMatchObject({ kind: "still", form: 1 });
    const grave = groundReading([...week, quake(1.5, 7.4, true)], NOW);
    expect(grave).toMatchObject({ kind: "grave", mood: "sad", form: 0, diary: [] });
    expect(quakesOf({ features: [{ properties: { mag: 5.4, place: "124 km WNW of Ambon, Indonesia", time: 1, alert: "green" }, geometry: { coordinates: [127, -3, 10] } }] })[0]).toMatchObject({ where: "Ambon, Indonesia", bad: false });
  });
  it("knows when there is no sea", () => {
    expect(seaReading("Leeds", { current: { wave_height: null } }).headline).toMatch(/^Couldn't/);
    expect(seaReading("Newquay", { current: { wave_height: 2.14 }, daily: { time: ["2026-12-27"], wave_height_max: [2.4] } })).toMatchObject({ kind: "big", now: "Out at sea off Newquay, the waves are 2.1 metres right now." });
  });
  it("says roughly what the space station is over", () => {
    expect(near(51.5, 0)).toBe("Britain");
    expect(near(36, 179)).toMatch(/Pacific/);
    expect(near(-24, 133)).toBe("Australia");
  });
});

describe("anything, and a day to wait for", () => {
  const views = (...n: number[]) => n.map((x, i) => ({ n: x, at: NOW - (n.length - i) * DAY }));
  it("feels a crowd against its usual one", () => {
    expect(wonderReading("Minecraft", views(1000, 1100, 900, 1000, 1050, 5000))).toMatchObject({ kind: "roaring", form: 1 });
    expect(wonderReading("Minecraft", views(1000, 1100, 900, 1000, 1050, 500))).toMatchObject({ kind: "hushed", form: -1 });
  });
  it("won't carry what is too heavy to joke about, and doesn't mind the rest", () => {
    for (const w of ["Pornhub", "Suicide", "Murder of Somebody", "The Holocaust", "Cocaine", "Adolf Hitler"]) expect(tooHeavy(w), w).toBe(true);
    for (const w of ["Minecraft", "Taylor Swift", "Octopus", "Black hole", "Manchester", "Middlesex", "Essex", "Grape", "Vapour", "Sussex", "Drapery"]) expect(tooHeavy(w), w).toBe(false);
  });
  it("counts down, misses it, and starts again next year", () => {
    const now = new Date(2026, 11, 27);
    expect(daysTo("2027-01-03", now)).toBe(7);
    expect(daysTo("2010-12-24", now)).toBe(-3);
    expect(daysTo("2010-12-10", now)).toBe(348);
    expect(daysTo("nonsense", now)).toBeNull();
    const sum = Array.from({ length: 15 }, (_, i) => bigDayReading("Glastonbury", "2027-06-23", new Date(2027, 5, 16 + i)).form!).reduce((a, b) => a + b, 0);
    expect(Math.abs(sum)).toBeLessThan(1.01);
  });
});

it("measures things only against themselves", () => {
  expect(against([1, 2], 9)).toBe(0); // too few to tell
  expect(against([5, 5, 5, 5], 5)).toBe(0);
  expect(against([4, 6, 4, 6], 5)).toBe(0);
  expect(against([400, 600, 400, 600], 550)).toBe(against([4, 6, 4, 6], 5.5));
  expect(new Set(MOOD_SOURCES.map((s) => s.id)).size).toBe(MOOD_SOURCES.length);
});
