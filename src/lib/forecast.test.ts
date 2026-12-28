import { describe, expect, it, vi } from "vitest";
import { forecastAt, forecastLines, readOpenMeteo } from "./forecast";

type Day = { lo: number; hi: number; code?: number; wet?: [number, number, number, number]; gust?: number };
/** What Open-Meteo sends. wet: from hour, to hour, chance, mm an hour. */
function sent(first: string, days: Day[], offset = 0, chances = true) {
  const date = (i: number) => new Date(Date.parse(`${first}T12:00Z`) + i * 864e5).toISOString().slice(0, 10);
  const hours = days.flatMap((d, i) => Array.from({ length: 24 }, (_, h) => {
    const falls = !!d.wet && h >= d.wet[0] && h < d.wet[1], t = d.lo + ((d.hi - d.lo) * (1 + Math.cos(((h - 14) * Math.PI) / 12))) / 2;
    return { time: `${date(i)}T${String(h).padStart(2, "0")}:00`, t, code: falls ? d.code ?? 61 : 3, p: falls ? d.wet![2] : 5, mm: falls ? d.wet![3] : 0, gust: d.gust ?? 15, day: h >= 8 && h < 16 ? 1 : 0 };
  }));
  return {
    utc_offset_seconds: offset,
    hourly: {
      time: hours.map((h) => h.time), temperature_2m: hours.map((h) => h.t), apparent_temperature: hours.map((h) => h.t - 4), weather_code: hours.map((h) => h.code),
      precipitation: hours.map((h) => h.mm), wind_speed_10m: hours.map((h) => h.gust / 2), wind_gusts_10m: hours.map((h) => h.gust), is_day: hours.map((h) => h.day),
      ...(chances ? { precipitation_probability: hours.map((h) => h.p) } : {}),
    },
    daily: { time: days.map((_, i) => date(i)), sunrise: days.map((_, i) => `${date(i)}T08:06`), sunset: days.map((_, i) => `${date(i)}T15:58`) },
  };
}
const week: Day[] = [{ lo: 3, hi: 10 }, { lo: 5, hi: 9, wet: [14, 19, 80, 1.5] }, { lo: 0, hi: 4 }, { lo: -3, hi: 1, code: 73, wet: [6, 10, 70, 1] }, { lo: 4, hi: 9 }, { lo: 6, hi: 11, wet: [9, 21, 55, 0.4] }, { lo: 6, hi: 12 }, { lo: 5, hi: 9, code: 95, wet: [16, 20, 65, 3], gust: 82 }, { lo: 5, hi: 9 }, { lo: 5, hi: 9 }];
const monday = Date.parse("2026-12-28T16:13Z"); // a Monday
const line = (lines: string[], start: string) => lines.find((l) => l.startsWith(start)) ?? "";

describe("the days ahead", () => {
  const lines = forecastLines(readOpenMeteo(sent("2026-12-28", week)), "London", monday);
  it("knows tomorrow and when the rain comes", () => {
    expect(lines[0]).toBe("In London it's 4pm on Monday 28 December.");
    expect(line(lines, "Tomorrow, Tuesday 29 December")).toMatch(/rain likely 2pm to 7pm \(up to 80%\).*Sunrise 08:06, sunset 15:58/);
    expect(line(lines, "Tomorrow morning")).toMatch(/rain unlikely \(5% at most\)/);
    expect(line(lines, "Tonight, 6pm to 6am")).toMatch(/feels as cold as/);
  });
  it("marks the weekend, snow, thunder and days that are a guess", () => {
    expect(line(lines, "Saturday 2 January (weekend), may still change:")).toMatch(/rain possible 9am to 9pm \(up to 55%\)/);
    expect(line(lines, "Sunday 3 January (weekend), may still change:")).toMatch(/rain unlikely/);
    expect(line(lines, "Thursday 31 December:")).toMatch(/snow likely 6am to 10am/);
    expect(line(lines, "Monday 4 January, only a rough guess")).toMatch(/thunder possible, gusts of 82 km\/h, dangerous/);
  });
  it("goes by the place's own clock", () => {
    const tokyo = forecastLines(readOpenMeteo(sent("2026-12-29", week, 9 * 3600)), "Tokyo", monday);
    expect(tokyo[0]).toBe("In Tokyo it's 1am on Tuesday 29 December.");
    expect(tokyo[1]).toMatch(/^The rest of this night, until 6am/);
    expect(line(tokyo, "Tomorrow, Wednesday 30 December")).toMatch(/2pm to 7pm/);
  });
  it("manages with a service that gives no chance of rain", () => {
    const l = forecastLines(readOpenMeteo(sent("2026-12-28", week, 0, false)), "Oslo", monday);
    expect(line(l, "Tomorrow, ")).toMatch(/rain likely 2pm to 7pm/);
    expect(line(l, "Tomorrow morning")).toMatch(/no rain expected/);
    expect(l.join()).not.toMatch(/%/);
  });
  it("says nothing rather than use an old forecast", () => expect(forecastLines(readOpenMeteo(sent("2026-12-20", week.slice(0, 3))), "London", monday)).toEqual([]));
  it("fits what the server takes", () => { expect(lines.length).toBeLessThanOrEqual(20); for (const l of lines) expect(l.length).toBeLessThanOrEqual(700); });
  it("gives null when it can't be reached, and asks again next time", async () => {
    const get = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValue({ ok: true, json: async () => sent("2026-12-28", week) });
    vi.stubGlobal("fetch", get);
    expect(await forecastAt({ lat: 1, lng: 2 })).toBeNull();
    expect((await forecastAt({ lat: 1, lng: 2 }))?.hours.length).toBe(240);
    await forecastAt({ lat: 1, lng: 2 });
    expect(get).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });
});
