import { describe, it, expect } from "vitest";
import {
  windowStartMs, roundId, currentRound, nextRound,
  isLocked, isBettable, msToEnd, templateIdOf,
  windowStartFromId, roundFromId, type RoundTemplate,
} from "./roundSchedule";

// battle-factory (supabase/functions/battle-factory/index.ts) is the source of
// truth these must mirror EXACTLY:
//   start  = floor(now / durationMs) * durationMs
//   end    = start + durationMs
//   cutoff = end - entryCutoffSeconds
//   id     = `${templateId}:${start.toISOString().slice(0,16)}`
function factoryId(templateId: string, nowMs: number, durMin: number): string {
  const ms = durMin * 60_000;
  const start = Math.floor(nowMs / ms) * ms;
  return `${templateId}:${new Date(start).toISOString().slice(0, 16)}`;
}

const T15: RoundTemplate = { id: "btc-updown-15m", durationMinutes: 15, entryCutoffSeconds: 30 };
const T1H: RoundTemplate = { id: "eth-updown-1h", durationMinutes: 60, entryCutoffSeconds: 30 };

describe("roundSchedule — deterministic windows matching battle-factory", () => {
  it("windowStartMs snaps down to the duration-aligned boundary", () => {
    // 2026-07-03T13:52:34Z → 15m window starts at 13:45:00
    const now = Date.parse("2026-07-03T13:52:34.567Z");
    const start = windowStartMs(now, 15);
    expect(new Date(start).toISOString()).toBe("2026-07-03T13:45:00.000Z");
  });

  it("roundId matches the factory's `${id}:${ISO.slice(0,16)}` byte-for-byte", () => {
    const now = Date.parse("2026-07-03T13:52:34Z");
    const start = windowStartMs(now, 15);
    expect(roundId(T15.id, start)).toBe(factoryId(T15.id, now, 15));
    expect(roundId(T15.id, start)).toBe("btc-updown-15m:2026-07-03T13:45");
  });

  it("currentRound gives id/start/end/cutoff consistent with the factory", () => {
    const now = Date.parse("2026-07-03T13:52:34Z");
    const r = currentRound(T15, now);
    expect(r.id).toBe(factoryId(T15.id, now, 15));
    expect(new Date(r.startMs).toISOString()).toBe("2026-07-03T13:45:00.000Z");
    expect(new Date(r.endMs).toISOString()).toBe("2026-07-03T14:00:00.000Z");
    // cutoff = end - 30s
    expect(r.cutoffMs).toBe(r.endMs - 30_000);
    expect(new Date(r.cutoffMs).toISOString()).toBe("2026-07-03T13:59:30.000Z");
  });

  it("hourly template snaps to the top of the hour", () => {
    const now = Date.parse("2026-07-03T13:52:34Z");
    const r = currentRound(T1H, now);
    expect(new Date(r.startMs).toISOString()).toBe("2026-07-03T13:00:00.000Z");
    expect(new Date(r.endMs).toISOString()).toBe("2026-07-03T14:00:00.000Z");
    expect(r.id).toBe("eth-updown-1h:2026-07-03T13:00");
  });

  it("nextRound is the immediately following window", () => {
    const now = Date.parse("2026-07-03T13:52:34Z");
    const cur = currentRound(T15, now);
    const nxt = nextRound(T15, now);
    expect(nxt.startMs).toBe(cur.endMs);
    expect(new Date(nxt.startMs).toISOString()).toBe("2026-07-03T14:00:00.000Z");
    expect(nxt.id).toBe("btc-updown-15m:2026-07-03T14:00");
  });

  it("isBettable/isLocked flip exactly at the 30s cutoff", () => {
    const now = Date.parse("2026-07-03T13:52:34Z");
    const r = currentRound(T15, now);
    expect(isBettable(r, r.startMs)).toBe(true);          // at open
    expect(isBettable(r, r.cutoffMs - 1)).toBe(true);     // 1ms before cutoff
    expect(isBettable(r, r.cutoffMs)).toBe(false);        // at cutoff
    expect(isLocked(r, r.cutoffMs - 1)).toBe(false);
    expect(isLocked(r, r.cutoffMs)).toBe(true);           // locked from cutoff on
    expect(isLocked(r, r.endMs)).toBe(true);
  });

  it("msToEnd counts down and floors at 0", () => {
    const now = Date.parse("2026-07-03T13:52:34Z");
    const r = currentRound(T15, now);
    expect(msToEnd(r, r.endMs - 5_000)).toBe(5_000);
    expect(msToEnd(r, r.endMs)).toBe(0);
    expect(msToEnd(r, r.endMs + 10_000)).toBe(0);
  });

  it("templateIdOf strips the window suffix (round-trips with the factory id)", () => {
    expect(templateIdOf("btc-updown-15m:2026-07-03T13:45")).toBe("btc-updown-15m");
    expect(templateIdOf("no-suffix")).toBe("no-suffix");
  });

  it("windowStartFromId parses the factory id suffix back to the window start", () => {
    expect(windowStartFromId("btc-updown-15m:2026-07-03T13:45"))
      .toBe(Date.parse("2026-07-03T13:45:00.000Z"));
    // Round-trips with roundId
    const start = windowStartMs(Date.parse("2026-07-03T13:52:00Z"), 15);
    expect(windowStartFromId(roundId("btc-updown-15m", start))).toBe(start);
  });

  it("windowStartFromId returns null for sim ids / bad suffixes", () => {
    expect(windowStartFromId("btc-updown-15m")).toBeNull();       // no suffix (sim)
    expect(windowStartFromId("foo:not-a-date")).toBeNull();
  });

  it("roundFromId reconstructs the exact window (not the current one)", () => {
    // A PAST instance id: roundFromId must return ITS window, independent of now.
    const r = roundFromId("btc-updown-15m:2026-07-03T13:45", 15, 30);
    expect(r).not.toBeNull();
    expect(new Date(r!.startMs).toISOString()).toBe("2026-07-03T13:45:00.000Z");
    expect(new Date(r!.endMs).toISOString()).toBe("2026-07-03T14:00:00.000Z");
    expect(r!.cutoffMs).toBe(r!.endMs - 30_000);
    expect(r!.id).toBe("btc-updown-15m:2026-07-03T13:45");
  });

  it("roundFromId returns null for a sim id with no window suffix", () => {
    expect(roundFromId("btc-updown-15m", 15, 30)).toBeNull();
  });

  it("id is stable across the whole window and changes at the boundary", () => {
    const a = currentRound(T15, Date.parse("2026-07-03T13:45:00Z")).id;
    const b = currentRound(T15, Date.parse("2026-07-03T13:59:59Z")).id;
    const c = currentRound(T15, Date.parse("2026-07-03T14:00:00Z")).id;
    expect(a).toBe(b);          // same window → same id all the way to :59
    expect(c).not.toBe(a);      // next window → new id
  });
});
