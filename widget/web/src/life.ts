/** What every weather scene is told, and what they share. */
import { type MutableRefObject, useCallback, useRef } from "react";
import type { DayPhase } from "../../../src/lib/daylight";
import type { ActorApi, OnMove } from "./Actor";
import type { BurstApi } from "./Bursts";

export type Life = {
  actor: MutableRefObject<ActorApi | null>; phase: DayPhase;
  /** Living in the weather. Otherwise its paws are busy, and the weather carries on without it. */
  holding: boolean;
  /** Stay put: someone is talking to it. */
  still: boolean;
  living: MutableRefObject<OnMove>; burst: MutableRefObject<BurstApi | null>;
};
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Was this moment of the move passed since the last frame? Moves that loop start again. */
export const passed = (from: number, to: number) => (t: number) => (to >= from ? from < t && t <= to : from < t || t <= to);

/** The special thing it does every so often, or at once when you ask. Call `tick` each frame. */
export function useTreat({ actor, holding, still }: Life, clip: string, first: number, again: number, start?: () => void) {
  const st = useRef({ wait: first, on: false }).current, quiet = useRef(calm()).current;
  const go = useCallback(() => {
    const a = actor.current;
    if (!a || st.on || !holding) return;
    st.on = true;
    start?.();
    void a.act(clip).then(() => { st.on = false; st.wait = again + Math.random() * 8; });
  }, [actor, holding, st, clip, again, start]);
  const tick = (d: number) => { if (holding && !still && !quiet && !st.on && (st.wait -= d) < 0) go(); };
  return { go, tick, st };
}
