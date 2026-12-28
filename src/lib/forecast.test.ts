import { describe, expect, it, vi } from "vitest";
import { codeOf, readNorway } from "../../api/_lib/norway.js";
import { dayKind, forecastAt, forecastLines, hourNow, readSent, type Sent } from "./forecast";

type Day = { lo: number; hi: number; symbol?: string; wet?: [number, number, number, number]; gust?: number };
/** What Norway sends: an entry an hour for sixty hours, then one every six. wet: from hour, to hour, chance, mm an hour. */
function norway(start: string, days: Day[], { offset = 0, nordic = true } = {}) {
  const from = Date.parse(start), first = Math.floor((from + offset * 36e5) / 864e5), all = [];
  const hourAt = (t: number) => {
    const there = t + offset * 36e5, d = days[Math.min(days.length - 1, Math.max(0, Math.floor(there / 864e5) - first))], h = Math.floor(there / 36e5) % 24, falls = !!d.wet && h >= d.wet[0] && h < d.wet[1];
    return { temp: d.lo + ((d.hi - d.lo) * (1 + Math.cos(((h - 14) * Math.PI) / 12))) / 2, gust: d.gust ?? 15, symbol: falls ? d.symbol ?? "rain" : "cloudy", chance: falls ? d.wet![2] : 5, mm: falls ? d.wet![3] : 0 };
  };
  for (let i = 0, t = from; t < from + 9.5 * 864e5; i++) {
    const step = i < 60 ? 1 : 6, x = hourAt(t), over = Array.from({ length: step }, (_, k) => hourAt(t + k * 36e5)), top = over.reduce((a, b) => (b.mm > a.mm ? b : a));
    const next = { summary: { symbol_code: top.symbol }, details: { precipitation_amount: over.reduce((n, o) => n + o.mm, 0), ...(nordic ? { probability_of_precipitation: Math.max(...over.map((o) => o.chance)) } : {}) } };
    all.push({ time: new Date(t).toISOString(), data: { instant: { details: { air_temperature: x.temp, relative_humidity: 80, cloud_area_fraction: 90, wind_speed: x.gust / 5.4, ...(nordic ? { wind_speed_of_gust: x.gust / 3.6 } : {}) } }, ...(step === 1 ? { next_1_hours: next } : {}), next_6_hours: next } });
    t += step * 36e5;
  }
  return { properties: { timeseries: all } };
}
const LONDON = { lat: 51.51, lng: -0.13, zone: "Europe/London" };
const read = (raw: object, place = LONDON, now = monday) => readSent(readNorway(raw, place, now) as Sent);
const week: Day[] = [{ lo: 3, hi: 10 }, { lo: 5, hi: 9, wet: [14, 19, 80, 1.5] }, { lo: 0, hi: 4 }, { lo: -3, hi: 1, symbol: "snow", wet: [6, 10, 70, 1] }, { lo: 4, hi: 9 }, { lo: 6, hi: 11, wet: [9, 21, 55, 0.4] }, { lo: 6, hi: 12 }, { lo: 5, hi: 9, symbol: "rainandthunder", wet: [16, 20, 65, 3], gust: 82 }, { lo: 5, hi: 9 }, { lo: 5, hi: 9 }];
const monday = Date.parse("2026-12-28T16:13Z"); // a Monday
const line = (lines: string[], start: string) => lines.find((l) => l.startsWith(start)) ?? "";

describe("the days ahead", () => {
  const f = read(norway("2026-12-28T16:00Z", week)), lines = forecastLines(f, "London", monday);
  it("has an hour for every hour, in the place's own time", () => {
    expect(f.hours[0].at).toBe("2026-12-28T16");
    expect(new Set(f.hours.map((h) => h.at)).size).toBe(f.hours.length);
    expect(f.hours.length).toBeGreaterThan(9 * 24);
    expect(hourNow(f, monday)).toMatchObject({ sky: "grey", tempC: expect.any(Number) });
    expect(f.sun["2026-12-29"]).toEqual({ rise: expect.stringMatching(/^08:0/), set: expect.stringMatching(/^1(5:5|6:0)/) });
  });
  it("knows tomorrow and when the rain comes", () => {
    expect(lines[0]).toBe("In London it's 4pm on Monday 28 December.");
    expect(line(lines, "Tomorrow, Tuesday 29 December")).toMatch(/: cold, for a proper coat; mostly cloudy when dry; rain likely 2pm to 7pm\. Sunrise 08:0\d, sunset 1/);
    expect(line(lines, "Tomorrow morning")).toMatch(/cloudy; dry$/);
    expect(line(lines, "Tonight, 6pm to 6am")).toMatch(/very cold, for a warm coat and gloves/);
  });
  it("marks the weekend, snow, thunder and days that aren't certain", () => {
    expect(line(lines, "Saturday 2 January (weekend), may still change:")).toMatch(/rain possible/);
    expect(line(lines, "Sunday 3 January (weekend), may still change:")).toMatch(/; dry$/);
    expect(line(lines, "Thursday 31 December:")).toMatch(/snow likely/);
    expect(line(lines, "Monday 4 January, only a rough guess")).toMatch(/thunder possible; dangerous wind all through/);
  });
  it("keeps the numbers out of the words", () => {
    const words = lines.filter((l) => !l.startsWith("NUMBERS"));
    expect(words.join()).not.toMatch(/°|%|km/);
    expect(line(lines, "NUMBERS, only")).toMatch(/tomorrow 6°C to 9°C, feels as low as \d°C, wet 80%, gusts 15 km\/h; .*Saturday 2 \d/);
  });
  it("knows the top of a day that is only read every six hours", () => {
    const raw = norway("2026-12-28T16:00Z", week);
    for (const s of raw.properties.timeseries.slice(60)) Object.assign(s.data.next_6_hours.details, { air_temperature_max: 13, air_temperature_min: -2 });
    expect(line(forecastLines(read(raw), "London", monday), "NUMBERS, only")).toMatch(/Saturday 2 -2°C to 13°C/);
  });
  it("goes by the place's own clock", () => {
    const tokyo = forecastLines(read(norway("2026-12-28T16:00Z", week, { offset: 9 }), { lat: 35.68, lng: 139.69, zone: "Asia/Tokyo" }), "Tokyo", monday);
    expect(tokyo[0]).toBe("In Tokyo it's 1am on Tuesday 29 December.");
    expect(tokyo[1]).toMatch(/^The rest of this night, until 6am/);
    expect(line(tokyo, "Tomorrow, Wednesday 30 December")).toMatch(/2pm to 7pm/);
  });
  it("manages where there is no chance of rain or gusts", () => {
    const l = forecastLines(read(norway("2026-12-28T16:00Z", week, { nordic: false })), "London", monday);
    expect(line(l, "Tomorrow, ")).toMatch(/rain likely 2pm to 7pm/);
    expect(line(l, "Tomorrow morning")).toMatch(/; dry/);
    expect(line(l, "Monday 4 January")).toMatch(/dangerous wind/);
    expect(l.join()).not.toMatch(/%|gusts/);
  });
  it("gives each day one word", () => {
    expect(["2026-12-29", "2026-12-30"].map((d) => dayKind(f, d))).toEqual(["rain", "grey"]);
    expect(dayKind(f, "2027-02-01")).toBeNull();
  });
  it("knows Norway's words", () => {
    expect(["clearsky_day", "fair_night", "partlycloudy_polartwilight", "cloudy", "fog", "lightrain", "heavyrainshowers_night", "lightsnow", "heavysnowshowers_day", "sleet", "lightssleetshowersandthunder_day"].map(codeOf)).toEqual([0, 1, 2, 3, 45, 61, 82, 71, 86, 63, 95]);
    const cold = read(norway("2026-12-28T16:00Z", [{ lo: 1, hi: 2, symbol: "sleet", wet: [0, 24, 90, 1] }]));
    expect(line(forecastLines(cold, "Oslo", monday), "Tonight")).toMatch(/sleet likely/);
  });
  it("says nothing rather than use an old forecast", () => expect(forecastLines(f, "London", monday + 20 * 864e5)).toEqual([]));
  it("fits what the server takes", () => { expect(lines.length).toBeLessThanOrEqual(20); for (const l of lines) expect(l.length).toBeLessThanOrEqual(1000); });
  it("gives null when it can't be reached, and asks again next time", async () => {
    const get = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValue({ ok: true, json: async () => readNorway(norway("2026-12-28T16:00Z", week), LONDON, monday) });
    vi.stubGlobal("fetch", get);
    expect(await forecastAt({ lat: 1, lng: 2 })).toBeNull();
    expect((await forecastAt({ lat: 1, lng: 2 }))?.hours.length).toBeGreaterThan(200);
    await forecastAt({ lat: 1, lng: 2 });
    expect(get.mock.calls.map((c) => c[0])).toEqual(["/api/weather?at=1.00,2.00", "/api/weather?at=1.00,2.00"]);
    vi.unstubAllGlobals();
  });
});
