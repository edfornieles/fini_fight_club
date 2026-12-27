/** A clear night with your Fini: it sits in the grass looking up, and wishes on shooting stars. Tap the sky to send one over. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three";
import { type StarApi, Starry } from "../../../src/components/three/weather/Starry";
import { TWIRL, WISH } from "./clips";
import { type Life, passed, useTreat } from "./life";
import { haptic } from "./native";
import { ambience, sound } from "./sound";

const TREATS = [{ clip: WISH.clip }, { clip: TWIRL.clip }];
const l = new Vector3(), r = new Vector3();
export function StarLife(life: Life) {
  const { actor, phase, living, burst } = life, time = useMemo(() => ({ value: 0 }), []), star = useRef<StarApi>(null);
  const { go, tick } = useTreat(life, TREATS, 4.6, 15);
  useEffect(() => ambience("stars"), []);
  living.current = (clip, from, to) => {
    const a = actor.current, on = passed(from, to);
    if (!a) return;
    if (clip === TWIRL.clip) { // nobody dances like nobody is watching, except under stars
      if (on(0.1)) { a.face("smug", 1900); sound.wish(); }
      TWIRL.spins.forEach((t, i) => { if (on(t)) { a.face(i % 2 ? "laugh" : "love", 1500); sound.heart(i + 2); if (a.paw(i % 2 ? "L" : "R", l)) burst.current?.("star", l, 4, 0.6); if (i === 2) { star.current?.(); sound.shoot(); } } });
      if (on(TWIRL.ends)) { a.face("thrilled", 900); sound.cheer(); }
    }
    if (clip !== WISH.clip) return;
    if (on(0.12)) { star.current?.(); sound.shoot(); }
    if (on(WISH.spots)) { a.face("wow", 1500); haptic("tick"); }
    if (on(WISH.folds - 0.15)) { a.face("smug", 1700); sound.wish(); }
    if (on(WISH.wished) && a.paw("L", l) && a.paw("R", r)) burst.current?.("star", l.lerp(r, 0.5), 7, 0.55);
    if (on(WISH.eee)) { a.face("thrilled", 1300); sound.giggle(); a.boing(0.08); }
  };
  useFrame((_, dt) => tick(Math.min(dt, 0.05)));
  return <Starry ref={star} time={time} when={phase === "evening" ? "evening" : "night"} onSky={go} />;
}
