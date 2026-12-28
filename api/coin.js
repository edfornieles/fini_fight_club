/**
 * GET /api/coin?coin=bitcoin   how eight well-known coins have been: a price for each of the last three weeks' days, and the one now
 *
 * Only ever a price for a Finiboo to feel. Never buying, wallets or tips, and no other coins: nobody should meet one here that was made
 * up last week to be sold to them.
 *
 * From CoinLore, which is free "for personal and commercial use, including websites, mobile apps", asks to be named where the price is
 * shown, and would like no more than about one question a second. Everybody asking about a coin shares one answer for ten minutes.
 *
 * It is a small company and promises nothing, so: if one half of it is down the other half will do, and if both are, the last answer
 * stands in for two days, which the page dates honestly. If it closes for good, this is the only file that has to learn a new address.
 */
const HOME = "https://api.coinlore.net/api/v2", DAY = 864e5, OLD = 2 * DAY;
/** What we call it: its number there, and its letters, to be sure that number still means the same coin. */
export const COINS = { bitcoin: [90, "BTC"], ethereum: [80, "ETH"], solana: [48543, "SOL"], dogecoin: [2, "DOGE"], litecoin: [1, "LTC"], cardano: [257, "ADA"], ripple: [58, "XRP"], chainlink: [2751, "LINK"] };
const reply = (body, status = 200, keep = "no-store") => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": keep } });
const KEEP = `public, max-age=60, s-maxage=600, stale-while-revalidate=1800, stale-if-error=${OLD / 1000}`;

async function ask(path) {
  const r = await fetch(HOME + path, { headers: { "user-agent": "Finiboo, fini.boo" }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

/** Either half may be missing. Null when what is left is too old or too little to say how today is going. */
export function coinDays(daily, ticker, letters, now = Date.now()) {
  // Whole days, each from midnight to midnight by the world's clock (UTC), so its last price belongs to the middle of it.
  const days = (daily?.data ?? []).map((d) => [Date.parse(d.time) + DAY / 2, Number(d.close)]).filter(([at, p]) => Number.isFinite(at) && p > 0).sort((a, b) => a[0] - b[0]).slice(-21);
  const t = (ticker?.data ?? []).find((x) => x.symbol === letters), price = Number(t?.price_usd), at = Date.parse(ticker?.meta?.synced_at ?? "") || now, change = Number(t?.percent_change_24h);
  if (price > 0 && now - at < OLD) {
    if (!days.length && t.percent_change_24h != null && change > -100) days.push([at - DAY, price / (1 + change / 100)]);
    days.push([at, price]);
  }
  return days.length > 1 && now - days.at(-1)[0] < OLD ? { closes: days.map((d) => d[1]), at: days.map((d) => d[0]) } : null;
}

export async function GET(request) {
  const name = new URL(request.url).searchParams.get("coin") ?? "", coin = Object.hasOwn(COINS, name) && COINS[name];
  if (!coin) return reply({ error: "Which coin?" }, 400);
  const [daily, ticker] = await Promise.all([`/coin/ohlcv/?coin=${coin[0]}&limit=21`, `/ticker/?id=${coin[0]}`].map((p) => ask(p).catch((e) => void console.warn("coin:", String(e?.message ?? e).slice(0, 80)))));
  const is = coinDays(daily, ticker, coin[1]);
  return is ? reply(is, 200, KEEP) : reply({ error: "Coin prices can't be reached just now" }, 502);
}
