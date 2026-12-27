/** A snowy day with your Fini: it catches a flake and watches it melt, pats a little snow Fini together, and throws the rest in the air.
 *  Tap the snow and it plays at once. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type Mesh, type MeshBasicMaterial, Vector3 } from "three";
import type { PuffApi } from "../../../src/components/three/weather/kit";
import { Flake, type SnowFini, SnowFriend, Snowy } from "../../../src/components/three/weather/Snowy";
import { ATLAST, FLAKE, SNOWPLAY } from "./clips";
import { calm, type Life, partyBeats, passed, useTreat } from "./life";
import { haptic } from "./native";
import { ambience, sound } from "./sound";

const paw = new Vector3(), other = new Vector3(), v = new Vector3();
export function SnowLife(life: Life) {
  const { actor, phase, holding, living } = life;
  const quiet = useMemo(calm, []), time = useMemo(() => ({ value: 0 }), []), puff = useRef<PuffApi>(null), flake = useRef<Mesh>(null), friend = useRef<SnowFini>({ made: 0, squash: 0 });
  const st = useRef({ fall: -1, breath: 1.5 }).current;
  const { go, tick, st: treat } = useTreat(life, SNOWPLAY.clip, 6.2, 15);
  useEffect(() => ambience("snow"), []);

  living.current = (clip, from, to) => {
    const a = actor.current, on = passed(from, to);
    if (!a) return;
    if (clip === ATLAST.clip) partyBeats(life, on);
    else if (clip === FLAKE.clip) {
      if (on(FLAKE.out - 0.2)) st.fall = 0;
      if (on(FLAKE.lands)) { a.face("wow", 480); sound.melt(); haptic("tick"); }
      if (on(FLAKE.looks - 0.1)) a.face("open", 800);
      if (on(FLAKE.melts)) { a.face("laugh", 950); sound.giggle(); }
    } else if (clip === SNOWPLAY.clip) {
      const k = a.size();
      SNOWPLAY.pats.forEach((t, i) => {
        if (!on(t)) return;
        friend.current.made = Math.max(friend.current.made, i + 1);
        friend.current.squash = 0.2;
        puff.current?.(v.set(0.72 * k, 0.16 + i * 0.2, 0.52), { count: 9, size: 0.1, power: 0.8, up: 0.5, life: 0.7, fall: 2.2, spread: 0.12 });
        a.face("munch", 300); // concentrating
        a.boing(-0.05);
        sound.crunch();
        haptic("tick");
      });
      if (on(SNOWPLAY.admires)) { a.face("love", 720); sound.heart(3); }
      if (on(SNOWPLAY.scoop)) { a.face("smug", 330); sound.crunch(); }
      if (on(SNOWPLAY.throws)) {
        if (a.paw("L", paw) && a.paw("R", other)) puff.current?.(paw.lerp(other, 0.5), { count: 125, size: 0.2, power: 3, up: 1.15, life: 2.5, fall: 5, spread: 0.24 });
        a.face("thrilled", 1500);
        a.boing(0.12);
        sound.poof();
        sound.cheer();
        haptic("heavy");
      }
      SNOWPLAY.shakes.forEach((t) => { if (on(t)) { puff.current?.(v.set(0, a.crown() - 0.2, 0.15), { count: 12, size: 0.09, power: 1.2, up: 0.25, life: 0.8, fall: 3.4, spread: 0.36 }); sound.poof(); a.face("smug", 420); } });
      if (on(SNOWPLAY.done)) a.face("laugh", 700);
    }
  };

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), a = actor.current, f = flake.current!;
    if (!a) return;
    // The flake comes down in a slow swing, lands, and is gone.
    const down = FLAKE.lands - FLAKE.out + 0.2, held = FLAKE.melts - FLAKE.lands;
    f.visible = false;
    if (st.fall >= 0) {
      st.fall += d;
      if (st.fall > down + held || !holding || treat.on || !a.paw("L", paw)) st.fall = -1;
      else {
        const u = Math.min(1, st.fall / down), melt = Math.max(0, (st.fall - down) / held);
        f.visible = true;
        f.position.set(paw.x + Math.sin(u * 7) * 0.2 * (1 - u), paw.y + 0.085 + (1 - u) * 1.25, paw.z + 0.1);
        f.rotation.set(-0.35 * u, Math.sin(st.fall * 1.7) * 0.5 * (1 - u), st.fall * 0.9 * (1 - u) + 0.4);
        f.scale.setScalar(0.16 * Math.min(1, u * 6) * (1 - 0.75 * melt ** 2.5));
        (f.material as MeshBasicMaterial).opacity = 1 - melt ** 5;
      }
    }
    st.breath -= d;
    if (st.breath < 0) { // you can see its breath
      st.breath = 2.7 + Math.random() * 1.4;
      a.mouth(v);
      puff.current?.(v.set(v.x, v.y - 0.06, v.z + 0.1), { count: 6, size: 0.12, power: 0.32, up: 0.45, life: 1.1, fall: -0.1, spread: 0.035, forward: 0.8 });
    }
    tick(d);
  });
  return (
    <>
      <Snowy ref={puff} phase={phase} time={time} calm={quiet} onSnow={go} />
      <SnowFriend at={[0.8, 0, 0.42]} state={friend} phase={phase} onPress={go} />
      <Flake ref={flake} />
    </>
  );
}
