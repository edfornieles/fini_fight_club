/**
 * Historical price fetcher — pulls real recent price history from CoinGecko's
 * market_chart endpoint so battle graphs show a real curve immediately (rather
 * than waiting for live polls to slowly accumulate samples).
 *
 * CoinGecko free tier: market_chart?days=1 returns ~5-minute granularity for
 * the last 24h. We fetch once per asset, cache in sessionStorage for 2 min,
 * and seed the velocity tracker + battle opening price from it.
 */

import { COINGECKO_IDS, type Symbol } from "./priceProviders";
import { seedSamples } from "./velocity";
import { setOpening } from "./openingPrices";

const CACHE_TTL_MS = 120_000;
const inflight = new Map<string, Promise<void>>();

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// Binance symbols for fine-grained 1-minute candles (covers the whole battle
// window at 1m resolution — far smoother than CoinGecko's 5-min market_chart).
const BINANCE_KLINE: Record<string, string> = {
  BTC: "BTCUSDT", ETH: "ETHUSDT", SOL: "SOLUSDT", DOGE: "DOGEUSDT",
  BNB: "BNBUSDT", LINK: "LINKUSDT", AVAX: "AVAXUSDT", UNI: "UNIUSDT",
  XRP: "XRPUSDT", ADA: "ADAUSDT", MATIC: "POLUSDT", XTZ: "XTZUSDT",
};

interface CachedSeries { samples: { price: number; ts: number }[]; fetchedAt: number }

function cacheKey(sym: string) { return `fini-hist-${sym}`; }

function readCache(sym: string): CachedSeries | null {
  try {
    const raw = sessionStorage.getItem(cacheKey(sym));
    if (!raw) return null;
    const c = JSON.parse(raw) as CachedSeries;
    if (Date.now() - c.fetchedAt > CACHE_TTL_MS) return null;
    return c;
  } catch { return null; }
}

/**
 * Fetch the last 24h of price history for a symbol, seed the velocity tracker,
 * and (if a battle + window are given) set the opening price to the real price
 * at the window's start. Safe to call repeatedly — dedupes + caches.
 */
export async function seedHistoryFor(
  symbol: string,
  opts?: { battleId?: string; windowMs?: number },
): Promise<void> {
  const sym = symbol as Symbol;
  const bsym = BINANCE_KLINE[symbol];
  const cgId = COINGECKO_IDS[sym];
  if (!bsym && !cgId) return;

  // Serve from cache if warm
  const cached = readCache(symbol);
  if (cached) {
    applySeed(symbol, cached.samples, opts);
    return;
  }
  // Dedupe concurrent fetches
  const existing = inflight.get(symbol);
  if (existing) { await existing; const c = readCache(symbol); if (c) applySeed(symbol, c.samples, opts); return; }

  const p = (async () => {
    let samples: { price: number; ts: number }[] = [];
    // Prefer fine 1-minute Binance candles (last ~2h → covers any battle window
    // at 1m resolution, so the curve is detailed from the first render).
    // Retry transient failures — a single dropped request used to leave an asset
    // permanently flat (no curve + opening snapped to ≈now), which looked like
    // "the price never moved" even when it had.
    if (bsym) {
      for (let attempt = 0; attempt < 3 && samples.length === 0; attempt++) {
        if (attempt > 0) await sleep(300 * attempt);
        try {
          const res = await fetch(`https://api.binance.com/api/v3/klines?symbol=${bsym}&interval=1m&limit=120`);
          if (res.ok) {
            const rows = await res.json() as unknown[];
            if (Array.isArray(rows)) {
              samples = rows
                .map((r) => ({ ts: Number((r as unknown[])[0]), price: Number((r as unknown[])[4]) }))
                .filter((s) => Number.isFinite(s.price) && s.price > 0);
            }
          } else if (res.status >= 400 && res.status < 500 && res.status !== 429) {
            break; // hard client error (bad symbol etc.) — don't hammer
          }
        } catch { /* network blip — retry, then fall through to CoinGecko */ }
      }
    }
    // Fallback: CoinGecko 5-min market_chart.
    if (samples.length === 0 && cgId) {
      try {
        const res = await fetch(`https://api.coingecko.com/api/v3/coins/${cgId}/market_chart?vs_currency=usd&days=1`);
        if (res.ok) {
          const json = await res.json() as { prices?: [number, number][] };
          samples = (json.prices ?? []).map(([ts, price]) => ({ ts, price }));
        }
      } catch { /* network error — graph falls back to live samples */ }
    }
    if (samples.length === 0) return;
    try { sessionStorage.setItem(cacheKey(symbol), JSON.stringify({ samples, fetchedAt: Date.now() })); } catch { /* ignore quota */ }
    applySeed(symbol, samples, opts);
  })();
  inflight.set(symbol, p);
  await p;
  inflight.delete(symbol);
}

function applySeed(
  symbol: string,
  samples: { price: number; ts: number }[],
  opts?: { battleId?: string; windowMs?: number },
): void {
  seedSamples(symbol, samples);
  // Set opening = the real price nearest the window start
  if (opts?.battleId && opts.windowMs) {
    const windowStart = Date.now() - opts.windowMs;
    // Find the sample closest to windowStart
    let best: { price: number; ts: number } | null = null;
    let bestDist = Infinity;
    for (const s of samples) {
      const d = Math.abs(s.ts - windowStart);
      if (d < bestDist) { bestDist = d; best = s; }
    }
    if (best) setOpening(opts.battleId, symbol, best.price);
  }
}
