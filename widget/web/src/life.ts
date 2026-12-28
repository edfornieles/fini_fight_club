/** What every weather scene is told, and what they share. */
import { type MutableRefObject, useCallback, useRef } from "react";
import { Vector3 } from "three";
import type { DayPart } from "../../../src/lib/dayparts";
import type { ActorApi, OnMove } from "./Actor";
import type { BurstApi } from "./Bursts";
import { ATLAST } from "./clips";
import { haptic } from "./native";
import { sound } from "./sound";

/** Something worth looking at. */
export type Sees = { at: Vector3; /** Too important to look anywhere else. */ now?: boolean } | null;
export type Life = {
  actor: MutableRefObject<ActorApi | null>; phase: DayPart;
  /** Living in the weather. Otherwise its paws are busy, and the weather carries on without it. */
  holding: boolean;
  /** Among streets and houses. */
  city: boolean;
  /** Lying down: whatever keeps the weather off should be over all of it. */
  tucked: boolean;
  /** Stay put: someone is talking to it. */
  still: boolean;
  /** How long this weather has lasted. */
  spell: Spell;
  /** 1 if this is its favourite weather, -1 if it could do without. */
  fond: -1 | 0 | 1;
  /** The liveliest thing around, for it to look at. */
  sees: MutableRefObject<Sees>;
  living: MutableRefObject<OnMove>; burst: MutableRefObject<BurstApi | null>;
};
/** "long": it has gone on longer than it usually does there. "over": something new at last, after a long run. "rainbow": the same, and the run was rain. "first": the first in months. */
export type Spell = "" | "long" | "over" | "rainbow" | "first";
export const isParty = (s: Spell) => s === "over" || s === "rainbow" || s === "first";
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Was this moment of the move passed since the last frame? Moves that loop start again. */
export const passed = (from: number, to: number) => (t: number) => (to >= from ? from < t && t <= to : from < t || t <= to);

/** The special thing it does every so often, or at once when you ask. Call `tick` each frame.
 *  On the day the weather changes it celebrates that first, and is slower to do anything special when it has gone on too long. */
export function useTreat({ actor, holding, still, spell, fond }: Life, treats: string | { clip: string; secs?: number }[], first: number, again: number, start?: () => void) {
  const list = useRef(typeof treats === "string" ? [{ clip: treats, secs: undefined }] : treats).current, clip = list[0].clip;
  const st = useRef({ wait: isParty(spell) ? 1.2 : spell === "long" ? first * 2 : first, on: false, party: isParty(spell), turn: 0 }).current, quiet = useRef(calm()).current;
  const play = useCallback((clip: string, secs?: number) => {
    const a = actor.current;
    if (!a || st.on || !holding) return;
    st.on = true;
    if (clip !== ATLAST.clip) start?.();
    void a.act(clip, 1, secs).then(() => { st.on = false; st.wait = (again + Math.random() * 8) * (fond > 0 ? 0.55 : fond < 0 ? 1.5 : 1); });
  }, [actor, holding, st, again, start, fond]);
  const go = useCallback(() => play(clip), [play, clip]);
  const tick = (d: number) => { if (holding && !still && !quiet && !st.on && (st.wait -= d) < 0) { if (st.party) play(ATLAST.clip); else { const next = list[st.turn++ % list.length]; play(next.clip, next.secs); } st.party = false; } };
  return { go, tick, st };
}

const at = new Vector3();
/** The faces, sounds and hearts of finally having something new. `shaken` is told how hard it is shaking itself. */
export function partyBeats({ actor, burst, spell }: Life, on: (t: number) => boolean, shaken?: () => void) {
  const a = actor.current;
  if (!a) return;
  if (on(ATLAST.sees)) { a.face("wow", 480); a.boing(0.12); }
  if (on(ATLAST.shakes)) { a.face("munch", 680); shaken?.(); sound.flutter(); haptic("tick"); }
  if (on(ATLAST.shaken)) a.face("thrilled", 1500);
  ATLAST.leaps.forEach((t) => { if (on(t)) { sound.swish(); a.face(t > 3 ? "laugh" : "thrilled", 900); } });
  ATLAST.lands.forEach((t, i) => { if (on(t)) { a.boing(-0.2); sound.boing(i * 3); haptic("heavy"); } });
  if (on(ATLAST.spins)) { a.face("laugh", 1300); sound.cheer(); }
  if (on(ATLAST.sky)) { a.face("love", 1500); burst.current?.(spell === "first" ? "star" : "heart", a.top(at), 7, 0.9); sound.wish(); }
}
