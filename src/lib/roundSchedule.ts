/**
 * roundSchedule — deterministic battle-window math, mirroring the server's
 * battle-factory (supabase/functions/battle-factory/index.ts).
 *
 * Battles are chained fixed windows: "BTC up/down every 15m", "ETH vs SOL every
 * 2h". Because the factory snaps each window to an epoch-aligned boundary and
 * names the instance deterministically, ANY client can compute — from the clock
 * alone — which round is live right now, when it ends, its entry cutoff, and its
 * exact instance id, WITHOUT querying Supabase.
 *
 * This is the scheduling half of the "run it for free" architecture: the client
 * stops polling battle_instances to discover rounds. The DB is only touched when
 * money moves (place / sell), and the settlement worker snapshots close prices.
 *
 * The ID + window math here MUST stay byte-for-byte identical to battle-factory:
 *   start  = floor(now / durationMs) * durationMs        (snapToWindow)
 *   end    = start + durationMs
 *   cutoff = end - entryCutoffSeconds
 *   id     = `${templateId}:${start.toISOString().slice(0,16)}`
 *
 * NON-BREAKING: nothing imports this yet. It's the seam the Stage-1 migration
 * will wire cryptoSim / BattlePage / findNextBattle onto.
 */

export interface RoundTemplate {
  /** e.g. "btc-updown-15m" — the stable template id used as the id prefix. */
  id: string;
  durationMinutes: number;
  /** Seconds before end when entries lock. Server default is 30. */
  entryCutoffSeconds: number;
}

export interface Round {
  /** Deterministic instance id — matches battle-factory's `${id}:${ISO16}`. */
  id: string;
  templateId: string;
  startMs: number;
  endMs: number;
  cutoffMs: number;
}

/** Snap a timestamp down to its duration-aligned window start (== snapToWindow). */
export function windowStartMs(nowMs: number, durationMinutes: number): number {
  const ms = durationMinutes * 60_000;
  return Math.floor(nowMs / ms) * ms;
}

/** The instance id battle-factory would assign to this window start. */
export function roundId(templateId: string, startMs: number): string {
  return `${templateId}:${new Date(startMs).toISOString().slice(0, 16)}`;
}

/** The round that is LIVE at `nowMs` for a template. */
export function currentRound(t: RoundTemplate, nowMs: number): Round {
  const startMs = windowStartMs(nowMs, t.durationMinutes);
  const endMs = startMs + t.durationMinutes * 60_000;
  return {
    id: roundId(t.id, startMs),
    templateId: t.id,
    startMs,
    endMs,
    cutoffMs: endMs - t.entryCutoffSeconds * 1_000,
  };
}

/** The round AFTER the one live at `nowMs` — the "up next" jump target. */
export function nextRound(t: RoundTemplate, nowMs: number): Round {
  const cur = currentRound(t, nowMs);
  return currentRound(t, cur.endMs); // one ms into the next window is enough; endMs is the boundary
}

/** True once the entry cutoff has passed for a round (matches the 30s server lock). */
export function isLocked(round: Round, nowMs: number): boolean {
  return nowMs >= round.cutoffMs;
}

/** True while the round is open for betting (started, not past cutoff). */
export function isBettable(round: Round, nowMs: number): boolean {
  return nowMs >= round.startMs && nowMs < round.cutoffMs;
}

/** Ms remaining until this round ends (0 once ended). */
export function msToEnd(round: Round, nowMs: number): number {
  return Math.max(0, round.endMs - nowMs);
}

/** Split an instance id back into its template id (everything before the ':'). */
export function templateIdOf(instanceId: string): string {
  const colon = instanceId.indexOf(":");
  return colon === -1 ? instanceId : instanceId.slice(0, colon);
}

/**
 * Parse the window-start ms out of a factory instance id
 * (`${templateId}:${ISO.slice(0,16)}`, e.g. "btc-updown-15m:2026-07-03T13:45").
 * Returns null for ids with no `:` suffix (sim/offline battles) or an
 * unparseable suffix. The suffix is minute-precision UTC, so we append ":00Z".
 */
export function windowStartFromId(instanceId: string): number | null {
  const colon = instanceId.indexOf(":");
  if (colon === -1) return null;
  const suffix = instanceId.slice(colon + 1);            // "2026-07-03T13:45"
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(suffix)) return null;
  const ms = Date.parse(`${suffix}:00Z`);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Reconstruct the exact Round for a given factory instance id — the window it
 * belongs to, NOT the window that's current now. This is how BattlePage derives
 * a server battle's true end/cutoff deterministically instead of trusting a
 * possibly-stale endsInMs snapshot (audit finding #1). Returns null if the id
 * has no parseable window suffix.
 */
export function roundFromId(instanceId: string, durationMinutes: number, entryCutoffSeconds: number): Round | null {
  const startMs = windowStartFromId(instanceId);
  if (startMs == null) return null;
  const endMs = startMs + durationMinutes * 60_000;
  return {
    id: instanceId,
    templateId: templateIdOf(instanceId),
    startMs,
    endMs,
    cutoffMs: endMs - entryCutoffSeconds * 1_000,
  };
}
