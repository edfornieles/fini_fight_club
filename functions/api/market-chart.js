/**
 * GET /api/market-chart?coin=BTC&window=1D
 *
 * Cloudflare Pages Function — a live price *series* for one Fini family coin
 * over the requested window, so the Explore card's backdrop graph is genuinely
 * live and tracks the selected timeframe (1H/1D/1W/1M/1Y). Same reason as
 * /api/markets: ad blockers commonly block api.coingecko.com client-side, so the
 * browser talks to its own origin instead.
 *
 * Response: { prices: number[] } — oldest → newest, downsampled to ~48 points.
 */
const COINGECKO_IDS = {
  BTC: "bitcoin", ETH: "ethereum", SOL: "solana", DOGE: "dogecoin",
  BNB: "binancecoin", LINK: "chainlink", AVAX: "avalanche-2",
  UNI: "uniswap", MATIC: "polygon-ecosystem-token", XTZ: "tezos",
};

// window → (CoinGecko days, fraction of the returned series to keep from the end)
const WINDOW_DAYS = { "1H": [1, 1 / 24], "1D": [1, 1], "1W": [7, 1], "1M": [30, 1], "1Y": [365, 1] };

const TIMEOUT_MS = 6_000;
const MAX_POINTS = 48;

function withTimeout(p, ms) {
  return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
}

function downsample(arr, n) {
  if (arr.length <= n) return arr;
  const step = arr.length / n;
  const out = [];
  for (let i = 0; i < n; i++) out.push(arr[Math.floor(i * step)]);
  out.push(arr[arr.length - 1]); // always keep the latest point
  return out;
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const coin = (url.searchParams.get("coin") || "BTC").toUpperCase();
  const win = url.searchParams.get("window") || "1D";
  const id = COINGECKO_IDS[coin];
  const [days, frac] = WINDOW_DAYS[win] || WINDOW_DAYS["1D"];
  if (!id) {
    return new Response(JSON.stringify({ error: `unknown coin ${coin}` }), {
      status: 400, headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
    });
  }
  const cg = `https://api.coingecko.com/api/v3/coins/${id}/market_chart?vs_currency=usd&days=${days}`;
  let prices;
  try {
    const r = await withTimeout(fetch(cg), TIMEOUT_MS);
    if (!r.ok) throw new Error(`cg ${r.status}`);
    const j = await r.json();
    prices = (j.prices || []).map((p) => p[1]).filter((n) => typeof n === "number");
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 502, headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
    });
  }
  if (frac < 1) prices = prices.slice(Math.floor(prices.length * (1 - frac)));
  prices = downsample(prices, MAX_POINTS);
  return new Response(JSON.stringify({ prices }), {
    headers: {
      "content-type": "application/json",
      "cache-control": "public, max-age=45, s-maxage=60",
      "access-control-allow-origin": "*",
    },
  });
}
