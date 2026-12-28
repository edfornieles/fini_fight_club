import { useEffect, useRef, useState } from "react";
import type { DojoFrame, DojoUnit } from "../game/dojo";
import { LAND_AT, playbackSpeed, settleAt, shotAt, withHits } from "../game/dojo/beats";

const leadOf = (units: DojoUnit[]) => {
  const i = units.findIndex((u) => u.hp > 0);
  return i < 0 ? units.length - 1 : i;
};

/** Clock for the beat on screen: how many shots have landed, and what to show. */
export function useDojoBeat(frame: DojoFrame, prev: DojoFrame | undefined, still: boolean) {
  const start = useRef(performance.now());
  const [state, setState] = useState({ frame, landed: 0, settled: true });
  useEffect(() => {
    start.current = performance.now();
    setState({ frame, landed: 0, settled: still });
    if (still) return;
    const timers = frame.hits.map((_, i) =>
      setTimeout(() => setState((s) => ({ ...s, landed: i + 1 })), ((shotAt(frame.hits, i) + LAND_AT) * 1000) / playbackSpeed()));
    timers.push(setTimeout(() => setState((s) => ({ ...s, settled: true })), (settleAt(frame) * 1000) / playbackSpeed()));
    return () => timers.forEach(clearTimeout);
  }, [frame, still]);
  const fresh = state.frame === frame;
  const settled = still || (fresh && state.settled);
  const landed = fresh ? state.landed : 0;
  // A Fini at zero health stays up until the beat ends, so it can answer back.
  const standing = settled || !prev ? frame : prev;
  return {
    frame,
    shown: settled || !prev ? frame : withHits(prev, frame.hits, landed),
    lead: { you: leadOf(standing.you), them: leadOf(standing.them) },
    landed, settled, start,
  };
}
export type DojoBeat = ReturnType<typeof useDojoBeat>;
