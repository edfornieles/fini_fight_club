/** A storm, with your Finiboo: sat in a den made of blankets with its lamp lit. It sees the lightning, counts, and hides from the thunder,
 *  which it was never frightened of at all. Tap the sky to send some over. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type Group, type PointLight, Vector3, Vector4 } from "three";
import type { Gust } from "../../../src/components/three/PaintedMeadow";
import { type BoltApi, Den, Stormy } from "../../../src/components/three/weather/Stormy";
import { ATLAST, HUDDLE, THUNDER } from "./clips";
import { calm, type Life, partyBeats, passed, useTreat } from "./life";
import { haptic } from "./native";
import { lantern } from "./props";
import { ambience, sound } from "./sound";

const v = new Vector3(), HALF = 1.5, SKY = { at: new Vector3(-0.8, 4.5, 2) };
export function StormLife(life: Life & { gust: Gust }) {
  const { actor, phase, living, burst, gust, sees } = life;
  const quiet = useMemo(calm, []), time = useMemo(() => ({ value: 0 }), []), shelter = useMemo(() => new Vector4(0, 2.4, -0.25, HALF * 0.92), []), lamp = useMemo(lantern, []);
  const bolt = useRef<BoltApi>(null), high = useRef(2.3), hung = useRef<Group>(null), light = useRef<PointLight>(null), st = useRef({ far: 5, rumble: -1, jolt: 0 }).current;
  const { go, tick, st: treat } = useTreat(life, THUNDER.clip, 7.5, 15);
  useEffect(() => ambience("storm"), []);

  living.current = (clip, from, to) => {
    const a = actor.current, on = passed(from, to);
    if (!a) return;
    if (clip === ATLAST.clip) partyBeats(life, on);
    else if (clip === HUDDLE.clip) {
      if (on(0.1)) a.face("calm", 1300);
      if (on(HUDDLE.up)) a.face("open", 1100);
      if (on(HUDDLE.peeps)) a.face("calm", 1300);
      if (on(HUDDLE.shivers)) a.face("poorly", 1100);
    } else if (clip === THUNDER.clip) {
      if (on(THUNDER.flash)) { bolt.current?.(1); a.face("wow", 1000); haptic("tick"); }
      THUNDER.counts.forEach((t, i) => { if (on(t)) { a.face(i === 2 ? "sleepy" : "open", 420); sound.count(i); } });
      if (on(THUNDER.boom)) { a.face("wow", 380); a.boing(0.2); st.jolt = 1; sound.thunder(1); haptic("heavy"); }
      if (on(THUNDER.boom + 0.38)) a.face("poorly", 1500);
      if (on(THUNDER.eye)) a.face("calm", 800);
      if (on(THUNDER.gone)) { a.face("wow", 600); sound.notice(); }
      if (on(THUNDER.brave)) { a.face("thrilled", 1150); sound.cheer(); burst.current?.("star", a.top(v), 6, 0.8); }
      if (on(THUNDER.bows)) { a.face("smug", 1000); sound.giggle(); }
    }
  };
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), a = actor.current, t = time.value;
    sees.current = SKY;
    // It comes in waves, and now and then somewhere far off.
    const blow = (quiet ? 0.4 : 0.85) + 0.2 * Math.sin(t * 0.6) + 0.15 * Math.sin(t * 1.7);
    gust.value += (blow - gust.value) * Math.min(1, d * 3);
    if (!treat.on && (st.far -= d) < 0) { st.far = 9 + Math.random() * 8; bolt.current?.(0.15); st.rumble = 2.6; }
    if (st.rumble > 0 && (st.rumble -= d) <= 0) sound.thunder(0.25);
    if (a) high.current += (Math.max(1.95, a.top(v).y + 0.3) - high.current) * Math.min(1, d * 5);
    shelter.y = high.current;
    st.jolt *= 1 - Math.min(1, d * 1.6);
    const h = hung.current!;
    h.position.set(-0.66, high.current * 0.5 + 0.14, 0.2);
    h.rotation.z = Math.sin(t * 2.1) * (0.05 + st.jolt * 0.35);
    light.current!.intensity = 1.15 + Math.sin(t * 7) * 0.1 + Math.sin(t * 11.3) * 0.08 - st.jolt * 0.4;
    tick(d);
  });
  return (
    <>
      <Stormy ref={bolt} phase={phase} time={time} shelter={shelter} calm={quiet} onSky={go} />
      <Den high={high} half={HALF} gust={gust} time={time} />
      <group ref={hung}><primitive object={lamp} /></group>
      <pointLight ref={light} position={[-0.8, 1.1, 1.1]} color="#ffcf86" distance={4} />
    </>
  );
}
