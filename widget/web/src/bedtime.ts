/** Going to see a sleeping Finiboo: it stirs on the ground, sits up, rubs its eyes and sees it's you. In the morning it stretches and washes its face too.
 *  At night, left in peace for a while, it nestles down in the grass and goes back to sleep. */
import { type MutableRefObject, useCallback, useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three";
import type { ActorApi, OnMove } from "./Actor";
import type { BurstApi } from "./Bursts";
import { NESTLE, ROUSE, STRETCH, WASH, WAVE } from "./clips";
import { calm, passed } from "./life";
import { haptic } from "./native";
import type { Pose } from "./props";
import { sound } from "./sound";

export type Sleep = "" | "night" | "morning";
type At = "asleep" | "waking" | "out" | "up" | "settling" | "again";
/** How long it stays up for you at night, in seconds, if you leave it be. */
const STAYS = 20;
const v = new Vector3();

export function useBedtime(o: { actor: MutableRefObject<ActorApi | null>; burst: MutableRefObject<BurstApi | null>; sleep: Sleep; /** A new number each time you come to look. */ visit: string; /** You want it for something else. */ busy: boolean; /** Too noisy to sleep: someone is here. */ company: boolean; onSees: () => void; onUp: () => void }) {
  const { actor, burst, sleep, visit, busy } = o;
  const [at, setAt] = useState<At>(sleep ? "asleep" : "up"), st = useRef({ wait: 0, turn: 0, came: "" }).current, told = useRef(o);
  told.current = o;
  // Worked out while drawing, so it is never seen up for a moment first.
  const came = `${visit} ${sleep}`;
  let now = at;
  if (st.came !== came) { st.came = came; st.turn++; st.wait = 2.2; now = sleep ? "asleep" : "up"; }
  useEffect(() => setAt(sleep ? "asleep" : "up"), [came, sleep]);
  if (busy || (o.company && now === "settling")) now = "up";
  useEffect(() => { if (busy && sleep) { st.turn++; st.wait = STAYS; setAt("up"); told.current.onUp(); } }, [busy, sleep, st]);

  const wake = useCallback(async () => {
    const a = actor.current, mine = st.turn, gone = () => mine !== st.turn;
    if (!a) return;
    st.wait = Infinity;
    setAt("waking");
    a.face("asleep", ROUSE.peeps * 1000);
    await a.act(ROUSE.clip);
    if (gone()) return;
    setAt("out");
    a.boing(0.3);
    burst.current?.("star", a.mouth(v), 8, 0.8);
    sound.boing(2);
    haptic("tick");
    if (told.current.sleep === "morning" && !calm()) for (const m of [STRETCH.clip, WASH.clip]) { await a.act(m); if (gone()) return; }
    st.wait = STAYS;
    setAt("up");
    told.current.onUp();
  }, [actor, burst, st]);
  const settle = useCallback(async () => {
    const a = actor.current, mine = st.turn;
    if (!a) return;
    st.wait = Infinity;
    setAt("settling");
    await a.act(NESTLE.clip);
    if (mine === st.turn) setAt("again");
  }, [actor, st]);
  useFrame((_, dt) => {
    if (!actor.current?.paw("L", v)) return;
    const night = sleep === "night" && now === "up" && !busy && !o.company;
    if ((now === "asleep" || now === "again" || night) && (st.wait -= Math.min(dt, 0.05)) < 0) void (night ? settle() : wake());
  });

  const beats: OnMove = (clip, from, to) => {
    const a = actor.current, on = passed(from, to);
    if (!a) return;
    if (clip === NESTLE.clip) {
      if (on(NESTLE.yawns)) { a.face("open", 1000); sound.sigh(); }
      if (on(NESTLE.turns - 0.2)) a.face("sleepy", 4200);
      NESTLE.pats.forEach((t) => { if (on(t)) { sound.flutter(); haptic("tick"); } });
      if (on(NESTLE.down)) { a.boing(-0.08); sound.poof(); }
      if (on(NESTLE.wriggles)) { a.face("smug", 900); sound.flutter(); }
      if (on(NESTLE.sighs)) { a.face("asleep", 3000); sound.sigh(); }
    } else if (clip === ROUSE.clip) {
      if (on(ROUSE.peeps)) a.face("sleepy", 330);
      if (on(ROUSE.no)) a.face("asleep", 560);
      if (on(ROUSE.up)) { a.face("sleepy", 800); sound.swish(); }
      if (on(ROUSE.rubs)) { a.face("munch", 1000); sound.flutter(); }
      if (on(ROUSE.yawns)) { a.face("open", 1000); sound.sigh(); }
      if (on(ROUSE.blinks)) a.face("sleepy", 380);
      if (on(ROUSE.sees)) { a.face("happy", 2500); a.boing(0.1); told.current.onSees(); }
      if (on(ROUSE.waves)) sound.heart(2);
      if (on(ROUSE.stands)) sound.boing(1);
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
    /** On the ground, or about to be. */
    low: now === "asleep" || now === "again" || now === "waking" || now === "settling",
    pose: now === "asleep" || now === "again" ? "asleep" as Pose : now === "waking" ? "waking" as Pose : now === "settling" ? "nodding" as Pose : undefined,
    /** Stroked in its sleep, it sleeps on. */
    hush: () => { if (now === "asleep" || now === "again") st.wait = 2.2; },
    /** Touching it wakes it at once, or keeps it up a while longer. */
    nudge: () => { if (now === "asleep" || now === "again") st.wait = 0; else if (now === "settling") { st.turn++; st.wait = STAYS; setAt("up"); void actor.current?.act(WAVE); } else if (now === "up") st.wait = STAYS; },
  };
}
