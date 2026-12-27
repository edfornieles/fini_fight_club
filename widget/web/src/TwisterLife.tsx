/** A tornado warning. Your Finiboo is indoors, in the doorway of a burrow, watching it go by a long way off, and now and then it ducks and holds its head.
 *  Nothing here is a game: there is nothing to tap in the sky, and it never pretends that it was brave. The words beside it are the real warning. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type Group, type PointLight, Vector3 } from "three";
import type { Gust } from "../../../src/components/three/PaintedMeadow";
import { Burrow, Twister } from "../../../src/components/three/weather/Twister";
import { SHELTER, HUDDLE } from "./clips";
import { calm, type Life, passed, useTreat } from "./life";
import { lantern } from "./props";
import { ambience, sound } from "./sound";

const v = new Vector3(), FAR = { at: new Vector3(-1.6, 3.4, -4) };
export function TwisterLife(life: Life & { gust: Gust }) {
  const { actor, phase, living, gust, sees } = life;
  const quiet = useMemo(calm, []), time = useMemo(() => ({ value: 0 }), []), lamp = useMemo(lantern, []);
  const high = useRef(2.3), hung = useRef<Group>(null), light = useRef<PointLight>(null), st = useRef({ push: 0 }).current;
  const { tick } = useTreat(life, SHELTER.clip, 5, 11);
  useEffect(() => ambience("tornado"), []);

  living.current = (clip, from, to) => {
    const a = actor.current, on = passed(from, to);
    if (!a) return;
    if (clip === HUDDLE.clip) {
      if (on(0.1)) a.face("calm", 1300);
      if (on(HUDDLE.up)) a.face("open", 1100);
      if (on(HUDDLE.shivers)) a.face("poorly", 1300);
    } else if (clip === SHELTER.clip) {
      if (on(SHELTER.hears)) { a.face("open", 700); st.push = 1; sound.gust(); }
      if (on(SHELTER.ducks)) { a.face("poorly", 3300); a.boing(-0.14); }
      if (on(SHELTER.peeks)) a.face("calm", 1500);
    }
  };
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), a = actor.current, t = time.value;
    sees.current = FAR;
    st.push *= 1 - Math.min(1, 0.6 * d);
    const blow = (quiet ? 0.35 : 0.8) + 0.15 * Math.sin(t * 0.7) + 0.1 * Math.sin(t * 1.9) + st.push * 0.5;
    gust.value += (blow - gust.value) * Math.min(1, d * 3);
    if (a) high.current += (Math.max(2.1, a.top(v).y) - high.current) * Math.min(1, d * 5);
    hung.current!.rotation.z = Math.sin(t * 2.3) * (0.06 + st.push * 0.16);
    light.current!.intensity = 1.2 + Math.sin(t * 7) * 0.08 + Math.sin(t * 11.3) * 0.06;
    tick(d);
  });
  return (
    <>
      <Twister phase={phase} time={time} gust={gust} calm={quiet} />
      <Burrow phase={phase} high={high} gust={gust} time={time} />
      <group ref={hung} position={[-0.86, 1.5, -0.1]}><primitive object={lamp} /></group>
      <pointLight ref={light} position={[-0.7, 1.3, 0.9]} color="#ffcf86" distance={4} />
    </>
  );
}
