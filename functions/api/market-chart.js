/**
 * GET /api/market-chart?coin=BTC&window=1D
 *
 * Cloudflare Pages Function — a live price *series* for one Fini family coin
 * over the requested window, so the Explore card's backdrop graph is live and
 * tracks the selected timeframe (1H/1D/1W/1M/1Y), and the Fini's mood (derived
 * from this same series) shifts with it.
 *
 * Primary source: Binance klines (no key, generous limits, distinct candles per
 * interval). Fallback: CoinGecko market_chart (rate-limited, so only on Binance
 * failure — e.g. a geo-blocked egress). Same response either way.
 *
 * Response: { prices: number[] } — oldest → newest, downsampled to ~60 points.
 */
const BINANCE_SYMBOLS = {
  BTC: "BTCUSDT", ETH: "ETHUSDT", SOL: "SOLUSDT", DOGE: "DOGEUSDT",
  BNB: "BNBUSDT", LINK: "LINKUSDT", AVAX: "AVAXUSDT", UNI: "UNIUSDT",
  MATIC: "POLUSDT", XTZ: "XTZUSDT",
};
const COINGECKO_IDS = {
  BTC: "bitcoin", ETH: "ethereum", SOL: "solana", DOGE: "dogecoin",
  BNB: "binancecoin", LINK: "chainlink", AVAX: "avalanche-2",
  UNI: "uniswap", MATIC: "polygon-ecosystem-token", XTZ: "tezos",
};
// window → Binance (interval, limit). Each spans the window with a smooth series.
const BINANCE_WINDOW = {
  "1H": ["1m", 60], "1D": ["15m", 96], "1W": ["2h", 84], "1M": ["8h", 90], "1Y": ["1d", 365],
};
// window → CoinGecko (days, fraction-from-end) for the fallback.
const CG_WINDOW = { "1H": [1, 1 / 24], "1D": [1, 1], "1W": [7, 1], "1M": [30, 1], "1Y": [365, 1] };

const TIMEOUT_MS = 6_000;
const MAX_POINTS = 60;

function withTimeout(p, ms) {
  return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
}
function downsample(arr, n) {
  if (arr.length <= n) return arr;
  const step = arr.length / n;
  const out = [];
  for (let i = 0; i < n; i++) out.push(arr[Math.floor(i * step)]);
  out.push(arr[arr.length - 1]);
  return out;
}

async function fromBinance(coin, win) {
  const sym = BINANCE_SYMBOLS[coin];
  if (!sym) return null;
  const [interval, limit] = BINANCE_WINDOW[win] || BINANCE_WINDOW["1D"];
  const url = `https://api.binance.com/api/v3/klines?symbol=${sym}&interval=${interval}&limit=${limit}`;
  const r = await withTimeout(fetch(url), TIMEOUT_MS);
  if (!r.ok) throw new Error(`binance ${r.status}`);
  const rows = await r.json();
  if (!Array.isArray(rows) || rows.length < 2) throw new Error("binance empty");
  return rows.map((c) => Number(c[4])).filter((n) => Number.isFinite(n)); // close price
}

async function fromCoinGecko(coin, win) {
  const id = COINGECKO_IDS[coin];
  if (!id) return null;
  const [days, frac] = CG_WINDOW[win] || CG_WINDOW["1D"];
  const url = `https://api.coingecko.com/api/v3/coins/${id}/market_chart?vs_currency=usd&days=${days}`;
  const r = await withTimeout(fetch(url), TIMEOUT_MS);
  if (!r.ok) throw new Error(`cg ${r.status}`);
  const j = await r.json();
  let prices = (j.prices || []).map((p) => p[1]).filter((n) => Number.isFinite(n));
  if (frac < 1) prices = prices.slice(Math.floor(prices.length * (1 - frac)));
  return prices;
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const coin = (url.searchParams.get("coin") || "BTC").toUpperCase();
  const win = url.searchParams.get("window") || "1D";
  let prices = null;
  try { prices = await fromBinance(coin, win); }
  catch { try { prices = await fromCoinGecko(coin, win); } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 502, headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
    });
  } }
  if (!prices || prices.length < 2) {
    return new Response(JSON.stringify({ error: `no series for ${coin}` }), {
      status: 404, headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
    });
  }
  return new Response(JSON.stringify({ prices: downsample(prices, MAX_POINTS) }), {
    headers: {
      "content-type": "application/json",
      "cache-control": "public, max-age=45, s-maxage=60",
      "access-control-allow-origin": "*",
    },
  });
}
