/** A hard frost, with your Finiboo: stamping its feet and blowing on its paws, until it finds out what the puddle has turned into.
 *  Tap the ice and it goes at once. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector2, Vector3 } from "three";
import { Frosty, Ice } from "../../../src/components/three/weather/Frosty";
import { type PuffApi, Puffs } from "../../../src/components/three/weather/kit";
import { ATLAST, SLIP, STAMP } from "./clips";
import { calm, type Life, partyBeats, passed, useTreat } from "./life";
import { haptic } from "./native";
import { ambience, sound } from "./sound";

const v = new Vector3(), w = new Vector3(), PUDDLE = { at: new Vector3(0.3, 0, 1.1) };
export function FrostLife(life: Life) {
  const { actor, phase, living, burst, sees } = life;
  const quiet = useMemo(calm, []), time = useMemo(() => ({ value: 0 }), []), skid = useMemo(() => new Vector2(), []), puff = useRef<PuffApi>(null);
  const st = useRef({ breath: 1.4, spray: 0 }).current;
  const { go, tick, st: treat } = useTreat(life, SLIP.clip, 7, 14);
  useEffect(() => ambience("frost"), []);
  const breathe = (big = false) => { const a = actor.current; if (a) { a.mouth(v); puff.current?.(v.set(v.x, v.y - 0.06, v.z + 0.1), { count: big ? 12 : 6, size: big ? 0.17 : 0.12, power: big ? 0.5 : 0.32, up: 0.45, life: big ? 1.5 : 1.1, fall: -0.1, spread: 0.04, forward: 0.8 }); } };

  living.current = (clip, from, to) => {
    const a = actor.current, on = passed(from, to);
    if (!a) return;
    if (clip === ATLAST.clip) partyBeats(life, on);
    else if (clip === STAMP.clip) {
      STAMP.steps.forEach((t) => { if (on(t)) sound.crunch(); });
      if (on(0.1)) a.face("poorly", 1700);
      if (on(STAMP.breath)) a.face("open", 480);
      STAMP.blows.forEach((t, i) => { if (on(t)) { breathe(true); if (!i) { a.face("munch", 900); sound.sigh(); } } });
      if (on(STAMP.rubs)) { a.face("smug", 1050); sound.rustle(); }
    } else if (clip === SLIP.clip) {
      if (on(SLIP.toe)) { a.face("open", 600); sound.melt(); }
      if (on(SLIP.on)) { a.face("wow", 1500); sound.slip(); haptic("click"); skid.x = 1; st.spray = 0.9; }
      SLIP.whoas.forEach((t) => { if (on(t)) { sound.slip(); haptic("tick"); a.boing(0.1); } });
      if (on(SLIP.glides)) { a.face("thrilled", 1300); sound.cheer(); }
      if (on(SLIP.off)) { a.boing(-0.2); sound.boing(2); haptic("heavy"); }
      if (on(SLIP.tada)) { a.face("laugh", 1300); burst.current?.("star", a.top(v), 6, 0.8); sound.wish(); breathe(true); }
    }
  };
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), a = actor.current;
    if (!a) return;
    sees.current = PUDDLE;
    skid.x *= 1 - Math.min(1, d * 0.09); // it freezes over again
    if (treat.on && (st.spray -= d) > 0 && a.paw("L", w) && a.paw("R", v)) puff.current?.(v.lerp(w, 0.5).set(v.x, 0.04, v.z + 0.1), { count: 2, size: 0.07, power: 1, up: 0.5, life: 0.5, fall: 3, spread: 0.12 });
    st.breath -= d;
    if (st.breath < 0) { st.breath = 2.3 + Math.random() * 1.2; breathe(); }
    tick(d);
  });
  return (
    <>
      <Frosty phase={phase} time={time} calm={quiet} />
      <Ice at={[0, 0.013, 0.52]} half={[1.14, 0.46]} time={time} phase={phase} skid={skid} onPress={go} />
      <Puffs ref={puff} colour="#f4faff" opacity={0.75} />
    </>
  );
}
