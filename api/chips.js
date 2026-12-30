/**
 * GET /api/chips   how computer chip shares have done as a group, for the last month of days
 *
 * One line for the whole group, so nobody is ever about one company. It starts at 100 and is never a price. Kept at the edge for half an
 * hour, so everybody asking costs one lookup. The group's days come from Yahoo Finance, like api/company.js: fine for trying out, but
 * Yahoo doesn't license them for a product that earns money, so swap `month` for a licensed feed before that. Nothing else has to change.
 */
const GROUP = "SOXX"; // a fund that holds thirty chip makers
const DAY = 864e5;

/** Days with no price are left out. [when, price], oldest first. */
export function days(raw) {
  const one = raw?.chart?.result?.[0], close = one?.indicators?.quote?.[0]?.close ?? [];
  return (one?.timestamp ?? []).map((t, i) => [t * 1000, close[i]]).filter(([, c]) => Number.isFinite(c) && c > 0);
}
async function month() {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${GROUP}?interval=1d&range=1mo`, { headers: { "user-agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return days(await r.json());
}
/** `shut`: nothing new for longer than a long weekend. */
export function group(all, now = Date.now()) {
  if (all.length < 2) return null;
  return { closes: all.map(([, c]) => Math.round((c / all[0][1]) * 1e4) / 100), at: all.map(([t]) => t), shut: now - all.at(-1)[0] > 5 * DAY };
}

export async function GET() {
  const send = (body, status, keep) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": keep ? "public, max-age=60, s-maxage=1800, stale-while-revalidate=86400" : "no-store" } });
  try {
    const g = group(await month());
    if (g) return send(g, 200, true);
  } catch { /* said below */ }
  return send({ error: "Chip shares can't be reached just now" }, 502, false);
}
