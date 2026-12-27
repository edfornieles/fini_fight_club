/**
 * GET /api/company?symbol=AAPL   the last month of closing prices
 * GET /api/company?q=nintendo    companies with that name
 *
 * Shares only: no funds, coins or anything that trades on borrowed money. Kept at the edge for ten minutes, so everybody asking about
 * the same company costs one lookup. The prices come from Yahoo Finance, which the app uses too: fine for trying out, but Yahoo doesn't
 * license them for a product that earns money, so swap this one file for a paid feed before that.
 */
const HEADERS = { "user-agent": "Mozilla/5.0" }, COINS = /crypto|bitcoin|ethereum|\bether\b|solana|dogecoin|litecoin|\bxrp\b|blockchain|stablecoin/i;
const reply = (body, status = 200, keep = 600) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": keep ? `public, max-age=60, s-maxage=${keep}, stale-while-revalidate=${keep * 3}` : "no-store" } });

async function ask(path) {
  const r = await fetch(`https://query1.finance.yahoo.com${path}`, { headers: HEADERS, signal: AbortSignal.timeout(6000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

/** "Nintendo Co., Ltd." is Nintendo to its friends. */
const friendly = (name) => { let n = name, was; do { was = n; n = n.replace(/[\s,]+(the|inc|incorporated|corp|corporation|co|company|ltd|limited|plc|n\.?v|s\.?a|a\.?g|s\.?e|holdings?|group)\.?$/i, "").trim(); } while (n !== was && n); return n || name; };
/** One of each: a big company is on the list once for every place it is traded. Home first, as far as the exchange tells. */
export function companies(quotes) {
  const seen = new Map();
  for (const x of quotes ?? []) {
    if (x.quoteType !== "EQUITY" || COINS.test(`${x.shortname} ${x.longname}`)) continue;
    const name = friendly(x.longname || x.shortname || x.symbol), key = name.toLowerCase(), was = seen.get(key), side = /otc|frankfurt|dusseldorf|düsseldorf|munich|berlin|stuttgart|hamburg|hanover|xetra|vienna|cboe|buenos|mexico|santiago|bao|são paulo|sao paulo/i.test(x.exchDisp ?? "");
    if (!was || (was.side && !side)) seen.set(key, { symbol: x.symbol, name, where: x.exchDisp ?? "", side });
  }
  return [...seen.values()].slice(0, 6).map(({ side, ...c }) => c);
}

/** Days with no price are left out. `shut`: the price isn't from today where it is traded. */
export function prices(raw, now = Date.now()) {
  const one = raw?.chart?.result?.[0], meta = one?.meta, close = one?.indicators?.quote?.[0]?.close ?? [];
  if (!meta || meta.instrumentType !== "EQUITY") return null;
  const days = (one.timestamp ?? []).map((t, i) => [t * 1000, close[i]]).filter(([, c]) => Number.isFinite(c) && c > 0);
  if (days.length < 2) return null;
  const there = (ms) => Math.floor((ms / 1000 + (meta.gmtoffset ?? 0)) / 86400);
  return { name: meta.shortName ?? meta.symbol, closes: days.map((d) => d[1]), at: days.map((d) => d[0]), shut: there((meta.regularMarketTime ?? 0) * 1000) < there(now) };
}

export async function GET(request) {
  const url = new URL(request.url), q = (url.searchParams.get("q") ?? "").trim().slice(0, 40), symbol = (url.searchParams.get("symbol") ?? "").trim().toUpperCase();
  try {
    if (q) {
      const found = await ask(`/v1/finance/search?newsCount=0&quotesCount=12&q=${encodeURIComponent(q)}`);
      return reply({ found: companies(found?.quotes) }, 200, 86400);
    }
    if (!/^[A-Z0-9.\-]{1,12}$/.test(symbol)) return reply({ error: "Which company?" }, 400, 0);
    const p = prices(await ask(`/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1mo`));
    return p ? reply(p) : reply({ error: "No such company" }, 404, 3600);
  } catch {
    return reply({ error: "Prices can't be reached just now" }, 502, 0);
  }
}
