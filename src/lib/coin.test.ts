import { afterEach, expect, it, vi } from "vitest";
// @ts-expect-error: one of Vercel's functions, in plain JavaScript
import { COINS, GET, coinDays } from "../../api/coin.js";
import { coin } from "./moreSources";
import { SOULS } from "../components/soul/souls";

const DAY = 864e5, NOW = Date.parse("2026-12-28T19:20:00Z");
/** As CoinLore really answered on 28 December 2026: newest first, and every number in quotes. */
const daily = { data: [["27", "49258.1"], ["26", "50100.4"], ["25", "49020.9"]].map(([d, close]) => ({ time: `2026-12-${d}T00:00:00Z`, open: "1", high: "1", low: "1", close, volume: "1" })), meta: { coin_id: "90", interval: "1d", limit: 21 } };
const ticker = { data: [{ id: "90", symbol: "BTC", name: "Bitcoin", price_usd: "48439.18", percent_change_24h: "-3.41" }], meta: { synced_at: "2026-12-28T19:18:01Z" } };
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
const online = (answer: (url: string) => unknown) => vi.stubGlobal("fetch", vi.fn(async (url: string) => { const a = answer(url); return a ? new Response(JSON.stringify(a)) : new Response("", { status: 503 }); }));
const get = (name: string) => GET(new Request(`http://x/api/coin?coin=${name}`)) as Promise<Response>;

it("puts the days in order, with the price now at the end", () => {
  const is = coinDays(daily, ticker, "BTC", NOW);
  expect(is.closes).toEqual([49020.9, 50100.4, 49258.1, 48439.18]);
  expect(new Date(is.at[2]).toISOString()).toBe("2026-12-27T12:00:00.000Z");
});
it("makes do with either half", () => {
  expect(coinDays(undefined, ticker, "BTC", NOW).closes.map(Math.round)).toEqual([50149, 48439]);
  expect(coinDays(daily, undefined, "BTC", NOW).closes).toHaveLength(3);
});
it("says nothing rather than something old, wrong or worthless", () => {
  expect(coinDays(daily, ticker, "BTC", NOW + 5 * DAY)).toBeNull();
  expect(coinDays(undefined, ticker, "ETH", NOW)).toBeNull(); // the number means another coin now
  expect(coinDays({ data: [{ time: "2026-12-27T00:00:00Z", close: "0" }] }, { data: [{ symbol: "BTC", price_usd: null }] }, "BTC", NOW)).toBeNull();
  expect(coinDays({}, { error: "gone" }, "BTC", NOW)).toBeNull();
});
it("answers for the eight coins and no others, and keeps the last answer for when it is down", async () => {
  vi.useFakeTimers({ now: NOW });
  online((url) => (url.includes("ohlcv") ? daily : ticker));
  const r = await get("bitcoin");
  expect(r.headers.get("cache-control")).toContain("stale-if-error=172800");
  expect((await r.json()).closes).toHaveLength(4);
  for (const other of ["shibainu", "constructor", ""]) expect((await get(other)).status).toBe(400);
  online(() => null);
  const down = await get("bitcoin");
  expect([down.status, down.headers.get("cache-control")]).toEqual([502, "no-store"]);
});
it("knows every coin the page offers", () => {
  const offered = SOULS.find((s) => s.id === "coin")!.ask!.popular.map((c) => c.config.coin);
  expect(offered.sort()).toEqual(Object.keys(COINS).sort());
});
it("reads as a day in the garden, with CoinLore named", async () => {
  vi.useFakeTimers({ now: NOW });
  online(() => coinDays(daily, ticker, "BTC", NOW));
  const r = await coin.resolve({ coin: "bitcoin", name: "Bitcoin" }, {} as never);
  expect([r.headline, r.pose]).toEqual(["Bitcoin went down 1.7% today", "down"]);
  online(() => coinDays(daily, undefined, "BTC", NOW));
  expect((await coin.resolve({ coin: "bitcoin", name: "Bitcoin" }, {} as never)).headline).toBe("Bitcoin went down 1.7% on Sunday");
  expect(coin.credit!.words).toBe("Data provided by CoinLore");
});
