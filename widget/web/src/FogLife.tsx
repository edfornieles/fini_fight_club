/** Fog, with your Finiboo: out with a lantern, peering this way and that. There is somebody over there. It says hello.
 *  Tap the shape and it goes to see at once. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type Group, Vector3 } from "three";
import { Bush, Foggy, type Glow, type Somebody } from "../../../src/components/three/weather/Foggy";
import { ATLAST, PEER, WHO } from "./clips";
import { calm, type Life, partyBeats, passed, useTreat } from "./life";
import { haptic } from "./native";
import { lantern } from "./props";
import { ambience, sound } from "./sound";

const paw = new Vector3(), BUSH = { at: new Vector3(1.12, 0.7, -0.4) };
export function FogLife(life: Life) {
  const { actor, phase, holding, tucked, living, burst, sees } = life;
  const quiet = useMemo(calm, []), time = useMemo(() => ({ value: 0 }), []), lamp = useMemo(lantern, []), hung = useRef<Group>(null);
  const glow = useRef<Glow>({ at: new Vector3(0.5, 0.6, 0.4), strength: 0.8 }).current, who = useRef<Somebody>({ seen: 0, rustle: 0 });
  const st = useRef({ found: false, bright: 1, swing: 0, speed: 0, x: 0 }).current;
  const { go, tick, st: treat } = useTreat(life, WHO.clip, 7, 15);
  useEffect(() => ambience("fog"), []);

  living.current = (clip, from, to) => {
    const a = actor.current, on = passed(from, to);
    if (!a) return;
    if (clip === ATLAST.clip) partyBeats(life, on);
    else if (clip === PEER.clip) {
      PEER.steps.forEach((t) => { if (on(t)) sound.tap(); });
      if (on(PEER.toes)) a.face("wow", 1200);
      if (on(PEER.over)) { a.face("smile", 900); sound.sigh(); }
    } else if (clip === WHO.clip) {
      if (on(0.1)) { who.current.rustle = 1; sound.rustle(); }
      if (on(WHO.jumps)) { a.face("wow", 520); sound.boing(4); haptic("click"); }
      if (on(WHO.hides)) a.face("poorly", 950);
      if (on(WHO.waves)) { a.face("open", 500); sound.heart(1); }
      if (on(WHO.waves + 0.5)) a.face("happy", 900);
      if (on(WHO.light)) { a.face("open", 720); st.bright = 1.5; }
      if (on(WHO.bush)) { st.found = true; a.face("wow", 420); a.boing(0.14); sound.wish(); haptic("tick"); }
      if (on(WHO.giggles)) { a.face("laugh", 1050); sound.giggle(); }
      if (on(WHO.bows)) { a.face("smug", 700); who.current.rustle = 0.8; sound.rustle(); }
      if (on(WHO.up)) { a.face("love", 900); st.bright = 1; burst.current?.("heart", paw.set(1.05, 1.5, -0.3), 4, 0.6); sound.heart(3); }
    }
  };
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), a = actor.current, h = hung.current!, w = who.current;
    if (!treat.on) { st.found = false; st.bright = 1; }
    w.seen += ((st.found ? 1 : 0) - w.seen) * Math.min(1, d * (st.found ? 5 : 0.7));
    sees.current = BUSH;
    const held = holding && !tucked && !!a?.paw("L", paw);
    if (!held) { paw.set(-0.95, 0.34, 0.35); } // stood on the grass, still lit
    h.position.lerp(paw, h.userData.placed ? 1 - Math.exp(-(held ? 26 : 6) * d) : 1);
    h.userData.placed = true;
    // It hangs, so it swings behind the paw.
    const v = (h.position.x - st.x) / Math.max(d, 0.001);
    st.x = h.position.x;
    st.speed += (-(st.swing + Math.max(-0.8, Math.min(0.8, v * 0.35))) * 60 - st.speed * 3.2) * d;
    st.swing += st.speed * d;
    h.rotation.z = st.swing;
    glow.at.set(h.position.x + Math.sin(st.swing) * 0.22, h.position.y - 0.2, h.position.z + 0.05);
    glow.strength += ((tucked ? 0.45 : 0.85) * st.bright - glow.strength) * Math.min(1, d * 4);
    tick(d);
  });
  return (
    <>
      <Foggy phase={phase} time={time} glow={glow} calm={quiet} />
      <Bush at={[1.12, 0, -0.85]} state={who} phase={phase} time={time} onPress={go} />
      <group ref={hung}><primitive object={lamp} /></group>
      <pointLight position={[0.4, 0.7, 0.9]} color="#ffd890" intensity={0.7} distance={3.2} />
    </>
  );
}
