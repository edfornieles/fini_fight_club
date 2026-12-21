/**
 * Live, continuously-escalating market odds — the Polymarket "one side pulls
 * away as the clock runs out" feel.
 *
 * The parimutuel pool only moves when a bet lands (every ~2 min from the bots),
 * so on its own the displayed % freezes between ticks — dead flat exactly when
 * the drama should peak. Instead we derive a LIVE probability every second from:
 *
 *   - the underlying's move so far (where the price actually is vs the open), and
 *   - time decay: as the window closes, a given move is harder to reverse, so the
 *     probability escalates toward 0/1.
 *
 * `liveProbA` blends that fair value with the pool's crowd sentiment, weighting
 * toward the time-decayed fair value as the battle runs down — so early it
 * reflects the crowd, and late it escalates toward whichever side is winning.
 *
 * MUST stay in sync with the worker (workers/battle-cron/worker.js) and the edge
 * functions (_shared/liveOdds.ts) so display == lock price == settlement.
 */

const DAILY_VOL: Record<string, number> = {
  BTC: 0.025, ETH: 0.035, BNB: 0.035, SOL: 0.05, XRP: 0.04,
  ADA: 0.05, LINK: 0.05, UNI: 0.05, DOGE: 0.06, AVAX: 0.05, MATIC: 0.05,
};
const dailyVol = (a: string) => DAILY_VOL[(a || "").toUpperCase()] ?? 0.04;

/** Std-dev of the asset's return over the battle window (vol scales with √time). */
function windowSigma(asset: string, durationMs: number): number {
  const mins = Math.max(1, durationMs / 60_000);
  return dailyVol(asset) * Math.sqrt(mins / 1440);
}
const normCdf = (x: number) => 1 / (1 + Math.exp(-1.702 * x)); // logistic ≈ Φ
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

/**
 * Blend pool sentiment (% on A) with the time-decayed fair value. Weight ramps
 * from ~0.35 early to ~0.95 at the close, so the line escalates as time runs out.
 * Returns an integer 0–100. If there's no fair value (missing price), returns the
 * pool % unchanged.
 */
export function liveProbA(poolPctA: number, fair: number | null, elapsedFraction: number): number {
  if (fair == null) return Math.round(poolPctA);
  const f = Math.min(1, Math.max(0, elapsedFraction));
  const w = Math.min(0.95, 0.35 + 0.6 * f * f);
  return Math.round((1 - w) * poolPctA + w * fair * 100);
}
