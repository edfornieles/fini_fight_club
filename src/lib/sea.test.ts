import { expect, it, vi } from "vitest";
// @ts-expect-error plain JS, a Vercel function
import { GET, around, readSea } from "../../api/sea.js";
import { seaReading } from "./moreSources";

const now = Date.parse("2026-12-28T18:00Z"), columnNames = ["time", "depth", "latitude", "longitude", "Thgt"];
/** Eight days, every three hours. Land has no number. */
const point = (lat: number, lng: number, high: ((day: number) => number) | null) => Array.from({ length: 58 }, (_, i) => [new Date(now + (i - 56) * 3 * 36e5).toISOString(), 0, lat, lng, high && high(Math.floor(i / 8))]);

it("asks for the points around a beach, in two pieces across Greenwich", () => {
  expect(around(50.42, -5.11)).toEqual([[49.5, 51.5, 354, 356]]);
  expect(around(50.8, -0.14)).toEqual([[50, 52, 359, 359.5], [50, 52, 0, 1]]);
  expect(around(-17.7, 178)).toEqual([[-18.5, -16.5, 177, 179]]);
});

it("takes the nearest sea, not land or a sea too far away", () => {
  const rows = [...point(50.5, 355, null), ...point(50.5, 354.5, (d) => 1 + d / 10), ...point(50, 354, () => 9)], newquay = { lat: 50.42, lng: -5.11, zone: "Europe/London" };
  const w = readSea([{ columnNames, rows }], newquay, now);
  expect(w.daily.time).toEqual(["2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28"]);
  expect(seaReading("Newquay", w)).toMatchObject({ kind: "big", now: expect.stringContaining("Out at sea off Newquay, the waves are 1.7 metres right now. Bigger than most days this week.") });
  expect(readSea([{ columnNames, rows }], { lat: 52.48, lng: -1.9, zone: "Europe/London" }, now)).toBeNull();
  expect(() => readSea([{ columnNames, rows }], newquay, now + 3 * 864e5)).toThrow("old waves");
});

it("tries the second home, and says so when there is no sea", async () => {
  vi.useFakeTimers({ now, toFake: ["Date"] });
  const get = vi.fn(async (_u: string) => new Response(JSON.stringify({ table: { columnNames, rows: point(50.5, 355, null) } })));
  get.mockRejectedValueOnce(new Error("down"));
  vi.stubGlobal("fetch", get);
  const r = await GET(new Request("http://x/api/sea?at=50.42,-5.11"));
  expect(seaReading("Leeds", await r.json()).headline).toMatch(/^Couldn't find any sea/);
  expect(get.mock.calls.map(([u]) => new URL(u).host)).toEqual(["pae-paha.pacioos.hawaii.edu", "upwell.pfeg.noaa.gov"]);
  expect(decodeURIComponent(new URL(get.mock.calls[0][0]).search)).toBe("?Thgt[(2026-12-21T18:00:00Z):3:(2026-12-28T21:00:00Z)][(0.0)][(49.5):1:(51.5)][(354):1:(356)]");
  expect((await GET(new Request("http://x/api/sea?at=newquay"))).status).toBe(400);
  vi.useRealTimers(); vi.unstubAllGlobals();
});
