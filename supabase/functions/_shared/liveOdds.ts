/**
 * Server-authoritative live odds — the lock price + cash-out price are derived
 * from the SAME live model the client displays (src/lib/liveOdds.ts) and the
 * worker prices on, so the price you see escalating is the price you bet at.
 * Keep these three in sync.
 */

const DAILY_VOL: Record<string, number> = {
  BTC: 0.025, ETH: 0.035, BNB: 0.035, SOL: 0.05, XRP: 0.04,
  ADA: 0.05, LINK: 0.05, UNI: 0.05, DOGE: 0.06, AVAX: 0.05, MATIC: 0.05,
};
const dailyVol = (a: string) => DAILY_VOL[(a || "").toUpperCase()] ?? 0.04;
function windowSigma(asset: string, durationMs: number): number {
  const mins = Math.max(1, durationMs / 60_000);
  return dailyVol(asset) * Math.sqrt(mins / 1440);
}
const normCdf = (x: number) => 1 / (1 + Math.exp(-1.702 * x));
const clampP = (p: number) => Math.min(0.97, Math.max(0.03, p));

export interface FairOpts {
  startA: number | null; spotA: number | null;
  startB?: number | null; spotB?: number | null;
  assetA: string; assetB?: string | null;
  elapsedFraction: number; durationMs: number;
}

/** P(side A wins) from the live move + time remaining. null if not computable. */
export function fairProbA(o: FairOpts): number | null {
  if (!o.startA || !o.spotA) return null;
  const remaining = Math.max(0.02, 1 - Math.min(0.999, Math.max(0, o.elapsedFraction)));
  if (o.assetB) {
    if (!o.startB || !o.spotB) return null;
    const rRel = (o.spotA - o.startA) / o.startA - (o.spotB - o.startB) / o.startB;
    const sig = Math.sqrt(windowSigma(o.assetA, o.durationMs) ** 2 + windowSigma(o.assetB, o.durationMs) ** 2) || 0.01;
    return clampP(normCdf(rRel / (sig * Math.sqrt(remaining))));
  }
  const r = (o.spotA - o.startA) / o.startA;
  const sig = windowSigma(o.assetA, o.durationMs) || 0.01;
  return clampP(normCdf(r / (sig * Math.sqrt(remaining))));
}

/** Blend pool sentiment (% on A) with time-decayed fair value; weight ramps
 *  0.35→0.95 over the battle so odds escalate near the close. Integer 0–100. */
export function liveProbA(poolPctA: number, fair: number | null, elapsedFraction: number): number {
  if (fair == null) return Math.round(poolPctA);
  const f = Math.min(1, Math.max(0, elapsedFraction));
  const w = Math.min(0.95, 0.35 + 0.6 * f * f);
  return Math.round((1 - w) * poolPctA + w * fair * 100);
}

const BN: Record<string, string> = {
  BTC: "BTCUSDT", ETH: "ETHUSDT", BNB: "BNBUSDT", SOL: "SOLUSDT", XRP: "XRPUSDT",
  ADA: "ADAUSDT", LINK: "LINKUSDT", UNI: "UNIUSDT", DOGE: "DOGEUSDT", AVAX: "AVAXUSDT", MATIC: "POLUSDT",
};
/** Live spot for a few assets via one Binance ticker call. {} on any failure
 *  so callers degrade gracefully to pool-only pricing. */
export async function fetchSpot(assets: (string | null | undefined)[]): Promise<Record<string, number>> {
  const want = [...new Set(assets.filter(Boolean).map((a) => (a as string).toUpperCase()))];
  const syms = want.map((a) => BN[a] ?? `${a}USDT`);
  if (!syms.length) return {};
  try {
    const url = `https://api.binance.com/api/v3/ticker/price?symbols=${encodeURIComponent(JSON.stringify(syms))}`;
    const r = await fetch(url);
    if (!r.ok) return {};
    const rows = await r.json();
    const out: Record<string, number> = {};
    for (const row of (Array.isArray(rows) ? rows : [])) {
      const sym = String(row.symbol);
      const asset = want.find((a) => (BN[a] ?? `${a}USDT`) === sym);
      if (asset) out[asset] = Number(row.price);
    }
    return out;
  } catch { return {}; }
}

/** Elapsed fraction [0,1] of a battle window. */
export function elapsedFraction(startIso: string, endIso: string, now = Date.now()): number {
  const t0 = new Date(startIso).getTime(), t1 = new Date(endIso).getTime();
  if (!(t1 > t0)) return 1;
  return Math.min(1, Math.max(0, (now - t0) / (t1 - t0)));
}
