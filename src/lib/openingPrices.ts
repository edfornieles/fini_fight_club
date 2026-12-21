/**
 * Per-battle opening price snapshots.
 *
 * When a Crypto Arena battle is first observed by the sim/resolver, we snap
 * its asset prices and stash them by battleId. Then "did the price move?"
 * questions become trivial: (current - opening) / opening.
 *
 * This replaces the previous 24h-change proxy with the actual within-window
 * change — the real signal a Polymarket-style bot would trade on.
 *
 * Memory-only by design: a fresh page load re-snaps using current prices,
 * which is fine because the SIM's endsAt is also re-snapped each session.
 */

import { getCachedPrices } from "./priceProviders";

interface Snapshot {
  /** battleId → assetSymbol → opening USD */
  prices: Record<string, number>;
  takenAt: number;
}

const snapshots: Map<string, Snapshot> = new Map();
// Closing prices, snapped ONCE when a battle's window ends. Frozen so a settled
// battle's outcome stops recomputing against the ever-moving live feed (which
// made close races like SOL vs AVAX flip winners every tick).
const closings: Map<string, Snapshot> = new Map();

/**
 * Record opening prices for a battle if not already snapped.
 * Idempotent — a re-call doesn't overwrite the original snapshot.
 */
export function snapBattleOpening(battleId: string, assets: string[]): void {
  if (snapshots.has(battleId)) return;
  const prices = getCachedPrices();
  if (!prices) return; // no price feed warm yet — snap on next attempt
  const opening: Record<string, number> = {};
  for (const sym of assets) {
    const p = prices[sym]?.usd;
    if (typeof p === "number" && p > 0) opening[sym] = p;
  }
  if (Object.keys(opening).length === 0) return; // nothing to snap
  snapshots.set(battleId, { prices: opening, takenAt: Date.now() });
}

/** Return the opening price for a battle's asset, or null if not snapped. */
export function openingFor(battleId: string, asset: string): number | null {
  return snapshots.get(battleId)?.prices[asset] ?? null;
}

/**
 * Snap CLOSING prices for a battle once its window has ended. Idempotent — the
 * first snap is frozen, so the settled outcome never changes afterwards. Only
 * call this for battles that have actually ended (the live feed at that moment
 * is the closest client-side proxy for the window-close price).
 */
export function snapBattleClosing(battleId: string, assets: string[]): void {
  if (closings.has(battleId)) return;
  const prices = getCachedPrices();
  if (!prices) return; // feed not warm yet — snap on a later attempt
  const closing: Record<string, number> = {};
  for (const sym of assets) {
    const p = prices[sym]?.usd;
    if (typeof p === "number" && p > 0) closing[sym] = p;
  }
  if (Object.keys(closing).length === 0) return;
  closings.set(battleId, { prices: closing, takenAt: Date.now() });
}

/** Frozen closing price for a battle's asset, or null if not snapped yet. */
export function closingFor(battleId: string, asset: string): number | null {
  return closings.get(battleId)?.prices[asset] ?? null;
}

/**
 * Explicitly set an opening price — used when we fetch the REAL historical
 * price at the battle's window start (from CoinGecko), which is more accurate
 * than snapping "now" when the page first loads.
 */
export function setOpening(battleId: string, asset: string, price: number): void {
  if (!Number.isFinite(price) || price <= 0) return;
  const snap = snapshots.get(battleId) ?? { prices: {}, takenAt: Date.now() };
  snap.prices[asset] = price;
  snapshots.set(battleId, snap);
}

/**
 * Fractional intra-window return = (current - opening) / opening for an
 * asset. Positive = up since battle start, negative = down.
 * Returns null when either price is unavailable.
 *
 * `liveCurrent` lets the caller pass the same live price it's displaying
 * (e.g. the velocity tick buffer) so the % readout never drifts away from
 * the headline price. A closed battle still uses its frozen close.
 */
export function intraWindowReturn(
  battleId: string,
  asset: string,
  liveCurrent?: number,
): number | null {
  const opening = openingFor(battleId, asset);
  if (opening == null) return null;
  // Once the battle has closed, use the FROZEN close so the result is stable;
  // while it's still live, prefer the caller's live price, else the cache.
  const cur =
    closingFor(battleId, asset) ??
    (typeof liveCurrent === "number" && liveCurrent > 0
      ? liveCurrent
      : getCachedPrices()?.[asset]?.usd);
  if (typeof cur !== "number" || cur <= 0) return null;
  return (cur - opening) / opening;
}

/** Total tracked battles (for diagnostics). */
export function snappedBattleCount(): number { return snapshots.size; }

/** Reset (tests / dev tools). */
export function clearAllOpenings(): void { snapshots.clear(); closings.clear(); }
