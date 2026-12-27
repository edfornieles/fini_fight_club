/** A windy day with your Finiboo: it leans in, holds its hat on and hangs on to a kite. Now and then the kite wins.
 *  Tap the kite and it goes up at once. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three";
import type { Gust } from "../../../src/components/three/PaintedMeadow";
import type { PuffApi } from "../../../src/components/three/weather/kit";
import { Puffs } from "../../../src/components/three/weather/kit";
import { Kite, type KitePose, Windy } from "../../../src/components/three/weather/Windy";
import { ATLAST, GALE, KITE } from "./clips";
import { calm, type Life, partyBeats, passed, useTreat } from "./life";
import { haptic } from "./native";
import { ambience, sound } from "./sound";

const v = new Vector3();
export function WindLife(life: Life & { gust: Gust; /** Nobody there to hold the kite. */ empty: boolean }) {
  const { actor, phase, holding, tucked, living, burst, gust, sees } = life;
  const quiet = useMemo(calm, []), time = useMemo(() => ({ value: 0 }), []), puff = useRef<PuffApi>(null);
  const kite = useRef<KitePose>({ grip: new Vector3(0.45, 0.8, 0.1), to: new Vector3(1.15, 2.5, -0.5), pull: 0.5, shown: true });
  const eyed = useRef({ at: new Vector3() }).current;
  const st = useRef({ push: 0, flying: false }).current;
  const { go, tick, st: treat } = useTreat(life, KITE.clip, 6.8, 13);
  useEffect(() => ambience("wind"), []);

  living.current = (clip, from, to) => {
    const a = actor.current, on = passed(from, to);
    if (!a) return;
    if (clip === ATLAST.clip) partyBeats(life, on);
    else if (clip === GALE.clip) {
      if (on(GALE.gust)) { st.push = 1; sound.gust(); a.face("wow", 900); haptic("tick"); }
      if (on(GALE.held)) a.face("munch", 700); // hnnng
      if (on(GALE.digs)) a.face("fierce", 1500);
    } else if (clip === KITE.clip) {
      KITE.tugs.forEach((t, i) => { if (on(t)) { a.face(i ? "wow" : "open", 520); sound.twang(i * 2); a.boing(0.1); haptic("tick"); st.push = 0.8; } });
      if (on(KITE.up)) { st.flying = true; st.push = 1.2; a.face("wow", 720); sound.gust(); puff.current?.(v.set(0, 0.05, 0.1), { count: 26, size: 0.16, power: 1.1, up: 0.4, life: 0.9, fall: 1.5, spread: 0.3 }); }
      if (on(KITE.wee)) { a.face("laugh", 2100); sound.cheer(); haptic("click"); }
      if (on(KITE.down)) { st.flying = false; a.face("munch", 380); a.boing(-0.24); sound.boing(0); haptic("heavy"); puff.current?.(v.set(0, 0.04, 0.15), { count: 22, size: 0.15, power: 1.2, up: 0.3, life: 0.8, fall: 2, spread: 0.28 }); }
      if (on(KITE.again)) { a.face("thrilled", 1300); sound.giggle(); }
      if (on(KITE.lands)) { a.boing(-0.12); sound.boing(3); if (a.paw("R", v)) burst.current?.("heart", v, 4, 0.6); }
    }
  };
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), a = actor.current, t = time.value, k = kite.current;
    st.push *= 1 - Math.min(1, 0.8 * d);
    const blow = (quiet ? 0.35 : 0.72) + 0.16 * Math.sin(t * 0.7) + 0.1 * Math.sin(t * 1.9) + st.push * 0.55;
    gust.value += (blow - gust.value) * Math.min(1, d * 4);
    if (!treat.on) st.flying = false;
    k.shown = holding && !tucked;
    eyed.at.copy(k.to);
    sees.current = k.shown ? eyed : null;
    if (!a || !a.paw("L", k.grip)) return;
    const high = st.flying ? 0.55 : 0, tall = a.top(v).y;
    k.to.set(1.12 + Math.sin(t * 0.9) * 0.12 + st.push * 0.12, Math.max(2.35, tall + 0.62) + Math.sin(t * 1.4) * 0.14 + high, -0.5);
    k.pull += ((st.flying ? 1 : 0.35 + st.push * 0.6) - k.pull) * Math.min(1, d * 6);
    tick(d);
  });
  return (
    <>
      <Windy phase={phase} time={time} gust={gust} calm={quiet} />
      {!life.empty && <Kite pose={kite} time={time} onPress={go} />}
      <Puffs ref={puff} colour="#f3f0dc" opacity={0.6} />
    </>
  );
}
