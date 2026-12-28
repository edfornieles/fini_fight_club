import { afterEach, expect, it, vi } from "vitest";
import { askNorway } from "../../api/_lib/norway.js";
import { findTowns, zoneAt } from "../../api/_lib/towns.js";
// @ts-expect-error plain JS, a Vercel function
import { GET } from "../../api/weather.js";
import { readSent, type Sent } from "./forecast";
import { rememberSky } from "./pastSky";

afterEach(() => vi.unstubAllGlobals());
const now = Date.parse("2026-12-28T16:00Z"), answer = (status = 200) => new Response(status === 304 ? null : JSON.stringify({ properties: {} }), { status, headers: { expires: new Date(now + 40 * 6e4).toUTCString(), "last-modified": "Mon, 28 Dec 2026 15:40:00 GMT" } });

it("says who is asking, waits until the answer runs out, then asks only for changes", async () => {
  const get = vi.fn(async (_url: string, _o: RequestInit) => answer(get.mock.calls.length > 1 ? 304 : 200)), ask = (t: number) => askNorway(51.51, -0.13, get as unknown as typeof fetch, t);
  await ask(now); await ask(now + 30 * 6e4);
  expect(get).toHaveBeenCalledTimes(1);
  expect(get.mock.calls[0]).toEqual(["https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=51.51&lon=-0.13", expect.objectContaining({ headers: { "user-agent": "Finiboo, fini.boo" } })]);
  expect((await ask(now + 41 * 6e4)).raw).toEqual({ properties: {} });
  expect(get.mock.calls[1][1].headers).toMatchObject({ "if-modified-since": "Mon, 28 Dec 2026 15:40:00 GMT" });
});

it("keeps an older forecast when Norway is down, and never asks in a rush", async () => {
  const get = vi.fn(async () => answer()) as unknown as typeof fetch, down = (async () => { throw new Error("down"); }) as unknown as typeof fetch, at = now + 864e5;
  await askNorway(1, 1, get, at);
  expect((await askNorway(1, 1, down, at + 2 * 36e5)).raw).toEqual({ properties: {} });
  await expect(askNorway(1, 1, down, at + 9 * 36e5)).rejects.toThrow("down");
  const rush = await Promise.allSettled(Array.from({ length: 9 }, (_, i) => askNorway(10 + i, 1, get, at + 864e5)));
  expect(rush.filter((r) => r.status === "fulfilled")).toHaveLength(5);
});

it("finds towns and their clocks", async () => {
  expect((await findTowns("leeds"))[0]).toEqual({ name: "Leeds", where: "England, United Kingdom", at: expect.stringMatching(/^53\.\d+,-1\.\d+$/) });
  expect((await findTowns("Lond"))[0].name).toBe("London");
  expect((await findTowns("reykjavik"))[0].name).toBe("Reykjavík");
  expect((await findTowns("Paris, Texas"))[0].where).toContain("Texas");
  expect(await findTowns("zzzzqq")).toEqual([]);
  expect(await Promise.all([zoneAt(51.51, -0.13), zoneAt(35.68, 139.69), zoneAt(40.71, -74.01), zoneAt(0, -140)])).toEqual(["Europe/London", "Asia/Tokyo", "America/New_York", "Etc/GMT+9"]);
});

it("answers only for a place, and to about a kilometre", async () => {
  const get = async (q: string) => (await GET(new Request(`http://x/api/weather?${q}`))) as Response;
  for (const q of ["", "at=here", "at=51.5072,-0.1276", "at=99.00,0.00"]) expect((await get(q)).status).toBe(400);
  vi.stubGlobal("fetch", async () => { throw new Error("down"); });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const r = await get("at=20.00,20.00");
  expect([r.status, r.headers.get("cache-control")]).toEqual([502, "no-store"]);
});

it("remembers the sky it has seen, for the diary", () => {
  const store: Record<string, string> = {};
  vi.stubGlobal("localStorage", { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } });
  const day = (date: string, code: number, temp: number) => readSent({ offset: 0, sun: {}, hours: Array.from({ length: 24 }, (_, h) => ({ at: `${date}T${String(h).padStart(2, "0")}`, temp, feels: temp, code, day: h > 7 && h < 16, chance: null, mm: 0, wind: 5, gust: null, uv: 0 })) } as Sent);
  const leeds = { lat: 53.8, lng: -1.55 }, see = (date: string, hour: string, code: number, temp: number) => rememberSky(leeds, day(date, code, temp), Date.parse(`${date}T${hour}:00Z`));
  see("2026-12-20", "09", 0, 3); see("2026-12-26", "09", 61, 8); see("2026-12-27", "18", 3, 6);
  expect(see("2026-12-28", "10", 71, 1)).toEqual([{ date: "2026-12-28", kind: "snow", high: 1 }, { date: "2026-12-27", kind: "grey", high: null }, { date: "2026-12-26", kind: "rain", high: 8 }]);
  expect(see("2026-12-28", "21", 3, 0)[0]).toEqual({ date: "2026-12-28", kind: "snow", high: 1 }); // the evening doesn't undo the day
  expect(rememberSky({ lat: 1, lng: 1 }, day("2026-12-28", 0, 9), now)).toHaveLength(1);
});
