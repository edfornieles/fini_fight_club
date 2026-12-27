/** A clear night with your Fini: it sits in the grass looking up, and wishes on shooting stars. Tap the sky to send one over. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three";
import { type StarApi, Starry } from "../../../src/components/three/weather/Starry";
import { WISH } from "./clips";
import { type Life, passed, useTreat } from "./life";
import { haptic } from "./native";
import { ambience, sound } from "./sound";

const l = new Vector3(), r = new Vector3();
export function StarLife(life: Life) {
  const { actor, phase, living, burst } = life, time = useMemo(() => ({ value: 0 }), []), star = useRef<StarApi>(null);
  const { go, tick } = useTreat(life, WISH.clip, 4.6, 15);
  useEffect(() => ambience("stars"), []);
  living.current = (clip, from, to) => {
    const a = actor.current, on = passed(from, to);
    if (!a || clip !== WISH.clip) return;
    if (on(0.12)) { star.current?.(); sound.shoot(); }
    if (on(WISH.spots)) { a.face("wow", 1500); haptic("tick"); }
    if (on(WISH.folds - 0.15)) { a.face("smug", 1700); sound.wish(); }
    if (on(WISH.wished) && a.paw("L", l) && a.paw("R", r)) burst.current?.("star", l.lerp(r, 0.5), 7, 0.55);
    if (on(WISH.eee)) { a.face("thrilled", 1300); sound.giggle(); a.boing(0.08); }
  };
  useFrame((_, dt) => tick(Math.min(dt, 0.05)));
  return <Starry ref={star} time={time} when={phase === "evening" ? "evening" : "night"} onSky={go} />;
}
