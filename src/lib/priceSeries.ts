/**
 * Live price *series* for a Fini family coin over a timeframe — powers the
 * backdrop graph behind the Explore Fini so it is genuinely live and tracks the
 * selected 1H/1D/1W/1M/1Y tab (the % chip and the graph now move together).
 *
 * Same-origin proxy (/api/market-chart, Cloudflare Pages Function) is tried
 * first because ad blockers commonly block api.coingecko.com in the browser;
 * direct CoinGecko is the fallback (e.g. `vite dev`, where /api/* isn't served).
 */
import { useEffect, useState } from "react";
import { COINGECKO_IDS } from "./priceProviders";
import type { TimeWindow } from "./familyDeltas";

// Historical series moves slowly; cache 5 min to stay well under CoinGecko's
// free-tier rate limit (per-coin market_chart is the rate-limit-prone call).
const TTL_MS = 300_000;
const MAX_POINTS = 48;
// window → (CoinGecko days, fraction of the series to keep from the end)
const WINDOW_DAYS: Record<TimeWindow, [number, number]> = {
  "1H": [1, 1 / 24], "1D": [1, 1], "1W": [7, 1], "1M": [30, 1], "1Y": [365, 1],
};

const cache = new Map<string, { prices: number[]; at: number }>();
const inflight = new Map<string, Promise<number[]>>();

function downsample(arr: number[], n: number): number[] {
  if (arr.length <= n) return arr;
  const step = arr.length / n;
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(arr[Math.floor(i * step)]);
  out.push(arr[arr.length - 1]);
  return out;
}

async function fetchDirect(coin: string, win: TimeWindow): Promise<number[]> {
  const id = COINGECKO_IDS[coin as keyof typeof COINGECKO_IDS];
  if (!id) return [];
  const [days, frac] = WINDOW_DAYS[win];
  const url = `https://api.coingecko.com/api/v3/coins/${id}/market_chart?vs_currency=usd&days=${days}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`coingecko market_chart ${r.status}`);
  const j = await r.json() as { prices?: [number, number][] };
  let prices = (j.prices ?? []).map(p => p[1]).filter(n => typeof n === "number");
  if (frac < 1) prices = prices.slice(Math.floor(prices.length * (1 - frac)));
  return downsample(prices, MAX_POINTS);
}

export async function fetchPriceSeries(coin: string, win: TimeWindow): Promise<number[]> {
  const key = `${coin}:${win}`;
  const c = cache.get(key);
  if (c && Date.now() - c.at < TTL_MS) return c.prices;
  const existing = inflight.get(key);
  if (existing) return existing;
  const p = (async () => {
    try {
      try {
        const r = await fetch(`/api/market-chart?coin=${coin}&window=${win}`);
        if (r.ok) {
          const j = await r.json() as { prices?: number[] };
          if (Array.isArray(j.prices) && j.prices.length > 1) {
            cache.set(key, { prices: j.prices, at: Date.now() });
            return j.prices;
          }
        }
      } catch { /* fall through to direct */ }
      const prices = await fetchDirect(coin, win);
      cache.set(key, { prices, at: Date.now() });
      return prices;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, p);
  return p;
}

/** Live price series for `coin` over `win`, refreshed every 60s. Null until loaded. */
export function usePriceSeries(coin: string | undefined, win: TimeWindow): number[] | null {
  const [data, setData] = useState<number[] | null>(null);
  useEffect(() => {
    if (!coin) { setData(null); return; }
    let on = true;
    const tick = () => { fetchPriceSeries(coin, win).then(d => { if (on) setData(d); }).catch(() => {}); };
    tick();
    const t = setInterval(tick, TTL_MS);
    return () => { on = false; clearInterval(t); };
  }, [coin, win]);
  return data;
}
