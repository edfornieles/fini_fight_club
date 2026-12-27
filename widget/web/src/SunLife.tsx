/** A clear day with your Fini: it turns its face up to the sun and breathes it in, and now and then a butterfly drops by.
 *  Tap the butterfly and it comes at once. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three";
import { Butterfly, type Flight, Sunny } from "../../../src/components/three/weather/Sunny";
import { Blooms, Rainbow, Shaken, type ShakenApi } from "../../../src/components/three/weather/AtLast";
import { ATLAST, BASK, FLUTTER, WILT } from "./clips";
import { calm, isParty, type Life, partyBeats, passed, useTreat } from "./life";
import { haptic } from "./native";
import { ambience, sound } from "./sound";

const paw = new Vector3();
export function SunLife(life: Life) {
  const { actor, phase, living, burst, spell } = life, party = isParty(spell), drops = useRef<ShakenApi>(null);
  const quiet = useMemo(calm, []), time = useMemo(() => ({ value: 0 }), []);
  const fly = useRef<Flight>({ to: new Vector3(1.1, 1.5, 0.2), sits: false });
  const st = useRef({ visit: "" as "" | "coming" | "here" | "off" }).current;
  const { go, tick, st: treat } = useTreat(life, FLUTTER.clip, 5.2, 14);
  useEffect(() => ambience("sun"), []);

  living.current = (clip, from, to) => {
    const a = actor.current, on = passed(from, to);
    if (!a) return;
    if (clip === BASK.clip) {
      if (on(0.5)) a.face("smug", 3600);
      if (on(BASK.sigh)) sound.sigh();
    } else if (clip === ATLAST.clip) partyBeats(life, on, () => { if (spell === "rainbow") drops.current?.(a.mouth(paw), a.size()); });
    else if (clip === WILT.clip) {
      if (on(0.1)) a.face("poorly", 1300);
      if (on(WILT.brow)) a.face("calm", 700);
      if (on(WILT.wiped)) { a.face("open", 650); sound.sigh(); if (a.paw("L", paw)) drops.current?.(paw, 0.35, 5); }
      WILT.fans.forEach((t, i) => { if (on(t)) { if (!i) a.face("smug", 1500); if (i % 2) sound.flutter(); } });
      if (on(WILT.sags)) a.face("poorly", 1000);
    } else if (clip === FLUTTER.clip) {
      if (on(FLUTTER.sees)) { a.face("wow", 700); st.visit = "coming"; }
      if (on(FLUTTER.lands - 0.35)) a.face("open", 600);
      if (on(FLUTTER.lands)) { st.visit = "here"; sound.flutter(); haptic("tick"); }
      if (on(FLUTTER.giggles)) { a.face("laugh", 1350); sound.giggle(); }
      if (on(FLUTTER.leaves)) { st.visit = "off"; a.face("wow", 420); sound.flutter(); }
      FLUTTER.hops.forEach((t, i) => { if (on(t)) { a.boing(-0.12); sound.boing(i * 2); haptic("tick"); } });
      if (on(FLUTTER.leaves + 0.45)) a.face("thrilled", 1100);
      if (on(FLUTTER.wave)) { a.face("happy", 900); if (a.paw("L", paw)) burst.current?.("heart", paw, 2, 0.5); }
    }
  };

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), a = actor.current, t = time.value, f = fly.current;
    if (!a) return;
    if (!treat.on) st.visit = "";
    f.sits = st.visit === "here";
    if ((st.visit === "coming" || st.visit === "here") && a.paw("L", paw)) f.to.set(paw.x, paw.y + 0.11, paw.z + 0.1);
    else if (st.visit === "off") f.to.set(1.5, a.top(paw).y + 1.1, -0.4); // up and away
    else { // about its business, never far
      const high = a.crown();
      f.to.set(0.95 + Math.sin(t * 0.41) * 0.3, high * 0.72 + Math.sin(t * 0.63) * 0.3 + 0.25, 0.35 + Math.sin(t * 0.37 + 1) * 0.35);
    }
    tick(d);
  });
  return (
    <>
      <Sunny phase={phase} time={time} calm={quiet} />
      {spell === "rainbow" && <Rainbow time={time} />}
      {party && <Blooms time={time} />}
      <Shaken ref={drops} />
      <Butterfly flight={fly} colours={phase === "dusk" || phase === "golden" || phase === "first" ? ["#ff8f6b", "#ffd0a0", "#a8456b"] : ["#5aa9ff", "#bfe6ff", "#3357b8"]} size={0.17} time={time} seed={0.4} onPress={go} />
    </>
  );
}
