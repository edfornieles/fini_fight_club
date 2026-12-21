/**
 * Live price *series* for a Fini family coin over a timeframe — powers the
 * backdrop graph behind the Explore Fini so it is genuinely live and tracks the
 * selected 1H/1D/1W/1M/1Y tab (the % chip and the graph now move together).
 *
 * Same-origin proxy (/api/market-chart, Cloudflare Pages Function) is tried
 * first; direct Binance klines is the fallback (e.g. `vite dev`). Binance gives
 * distinct candles per interval and isn't aggressively rate-limited like the
 * per-coin CoinGecko endpoint, so the graph reliably differs across timeframes.
 */
import { useEffect, useState } from "react";
import type { TimeWindow } from "./familyDeltas";

const TTL_MS = 300_000;
const MAX_POINTS = 60;
const BINANCE_SYMBOLS: Record<string, string> = {
  BTC: "BTCUSDT", ETH: "ETHUSDT", SOL: "SOLUSDT", DOGE: "DOGEUSDT",
  BNB: "BNBUSDT", LINK: "LINKUSDT", AVAX: "AVAXUSDT", UNI: "UNIUSDT",
  MATIC: "POLUSDT", XTZ: "XTZUSDT",
};
// window → Binance (interval, limit) — each spans the window with a smooth series.
const BINANCE_WINDOW: Record<TimeWindow, [string, number]> = {
  "1H": ["1m", 60], "1D": ["15m", 96], "1W": ["2h", 84], "1M": ["8h", 90], "1Y": ["1d", 365],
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
  const sym = BINANCE_SYMBOLS[coin];
  if (!sym) return [];
  const [interval, limit] = BINANCE_WINDOW[win];
  const url = `https://api.binance.com/api/v3/klines?symbol=${sym}&interval=${interval}&limit=${limit}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`binance klines ${r.status}`);
  const rows = await r.json() as unknown[];
  if (!Array.isArray(rows)) return [];
  const prices = rows.map(c => Number((c as unknown[])[4])).filter(n => Number.isFinite(n));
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
