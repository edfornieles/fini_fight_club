/** Going to see a sleeping Fini: it stirs, rubs its eyes, sees it's you and hops out of bed. In the morning it stretches and washes its face too. */
import { type MutableRefObject, useCallback, useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three";
import type { ActorApi, OnMove } from "./Actor";
import type { BurstApi } from "./Bursts";
import { ROUSE, STRETCH, WASH } from "./clips";
import { calm, passed } from "./life";
import { haptic } from "./native";
import type { Pose } from "./props";
import { sound } from "./sound";

export type Sleep = "" | "night" | "morning";
type At = "asleep" | "waking" | "out" | "up";
const v = new Vector3();

export function useBedtime(o: { actor: MutableRefObject<ActorApi | null>; burst: MutableRefObject<BurstApi | null>; sleep: Sleep; /** A new number each time you come to look. */ visit: string; /** You want it for something else. */ busy: boolean; onSees: () => void; onUp: () => void }) {
  const { actor, burst, sleep, visit, busy } = o;
  const [at, setAt] = useState<At>(sleep ? "asleep" : "up"), st = useRef({ wait: 0, turn: 0, came: "" }).current, told = useRef(o);
  told.current = o;
  // Worked out while drawing, so it is never seen up for a moment first.
  const came = `${visit} ${sleep}`;
  let now = at;
  if (st.came !== came) { st.came = came; st.turn++; st.wait = 2.2; now = sleep ? "asleep" : "up"; }
  useEffect(() => setAt(sleep ? "asleep" : "up"), [came, sleep]);
  if (busy) now = "up";
  useEffect(() => { if (busy && sleep) { st.turn++; setAt("up"); told.current.onUp(); } }, [busy, sleep, st]);

  const wake = useCallback(async () => {
    const a = actor.current, mine = st.turn, gone = () => mine !== st.turn;
    if (!a) return;
    st.wait = Infinity;
    setAt("waking");
    await a.act(ROUSE.clip);
    if (gone()) return;
    setAt("out");
    a.boing(0.3);
    burst.current?.("star", a.mouth(v), 8, 0.8);
    sound.boing(2);
    haptic("tick");
    if (told.current.sleep === "morning" && !calm()) for (const m of [STRETCH.clip, WASH.clip]) { await a.act(m); if (gone()) return; }
    setAt("up");
    told.current.onUp();
  }, [actor, burst, st]);
  useFrame((_, dt) => {
    if (now === "asleep" && actor.current?.paw("L", v) && (st.wait -= Math.min(dt, 0.05)) < 0) void wake();
  });

  const beats: OnMove = (clip, from, to) => {
    const a = actor.current, on = passed(from, to);
    if (!a) return;
    if (clip === ROUSE.clip) {
      if (on(ROUSE.peeps)) a.face("sleepy", 330);
      if (on(ROUSE.no)) a.face("asleep", 560);
      if (on(ROUSE.rubs)) { a.face("munch", 1350); sound.flutter(); }
      if (on(ROUSE.yawns)) { a.face("open", 1000); sound.sigh(); }
      if (on(ROUSE.blinks)) a.face("sleepy", 380);
      if (on(ROUSE.sees)) { a.face("happy", 2500); a.boing(0.1); told.current.onSees(); }
      if (on(ROUSE.waves)) sound.heart(2);
    } else if (clip === STRETCH.clip) {
      if (on(STRETCH.folds)) a.face("calm", 900);
      if (on(STRETCH.up)) { a.face("munch", 1650); sound.swish(); }
      if (on(STRETCH.phew)) { a.face("open", 330); sound.sigh(); }
      if (on(STRETCH.shakes)) { a.face("laugh", 800); sound.flutter(); }
    } else if (clip === WASH.clip) {
      if (on(WASH.scrubs[0])) a.face("smug", 1700);
      WASH.scrubs.forEach((t, i) => { if (on(t)) { sound.plip(); a.boing(i % 2 ? 0.04 : -0.04); } });
      if (on(WASH.ear)) a.face("smile", 1100);
      if (on(WASH.clean)) { a.face("thrilled", 1000); burst.current?.("star", a.mouth(v), 10, 0.7); sound.wish(); haptic("tick"); }
    }
  };
  return {
    up: now === "up", beats,
    pose: now === "asleep" ? "asleep" as Pose : now === "waking" ? "waking" as Pose : undefined,
    /** Touching it wakes it at once. */
    nudge: () => { if (now === "asleep") st.wait = 0; },
  };
}
