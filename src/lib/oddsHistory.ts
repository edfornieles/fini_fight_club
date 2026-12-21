/**
 * Per-battle odds (crowd probability) history — the data behind the live
 * "odds over time" line. The sim moves sideA.pct as bets land; we sample it
 * once a second so the battle page can draw the probability snaking up and down
 * (Polymarket's signature). Memory-only: a reload re-seeds from the live value.
 */
const series = new Map<string, number[]>(); // battleId → sideA % samples, oldest → newest
const MAX = 180; // ~3 min at 1 sample/s

export function recordOdds(battleId: string, pctA: number): void {
  if (!battleId || !Number.isFinite(pctA)) return;
  const arr = series.get(battleId) ?? [];
  arr.push(pctA);
  if (arr.length > MAX) arr.shift();
  series.set(battleId, arr);
}

/** Sampled sideA % over time (oldest → newest). */
export function oddsSeries(battleId: string): number[] {
  return series.get(battleId) ?? [];
}

export function clearOddsHistory(): void { series.clear(); }
