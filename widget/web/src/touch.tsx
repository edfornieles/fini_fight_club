/** Being touched. Stroke its head and it leans into your hand. Rub its tummy and it wriggles. Keep a finger still on it and it takes hold, whatever the weather is doing.
 *  Asleep, it only smiles: it takes a tap to wake it. */
import { type MutableRefObject, useEffect, useMemo, useRef, useState } from "react";
import { type ThreeEvent, useFrame } from "@react-three/fiber";
import { AdditiveBlending, type Mesh, type MeshBasicMaterial, ShaderMaterial, Vector3 } from "three";
import { FLAT, useDrawn } from "../../../src/components/three/weather/kit";
import type { ActorApi } from "./Actor";
import type { BurstApi } from "./Bursts";
import { GIGGLE } from "./clips";
import { haptic } from "./native";
import { sound } from "./sound";

/** Further than this, in pixels, is a stroke and not a tap. */
const STEADY = 12, /** Kept still this long, in seconds, it takes your finger. */ HOLD = 0.45, /** Two heartbeats, in seconds. */ BEAT = 1.05;
const v = new Vector3(), w = new Vector3();
type Touching = {
  actor: MutableRefObject<ActorApi | null>; burst: MutableRefObject<BurstApi | null>;
  asleep: boolean;
  /** Nothing else is going on that needs its paws. */
  free: boolean;
  /** Upset enough that it will take your finger in the middle of anything. */
  upset: MutableRefObject<boolean>;
  /** Where on the glass is that, in its world? */
  at: (x: number, y: number) => Vector3 | null;
  onTap: () => void;
  /** Stroked in its sleep. */
  onHush: () => void;
  /** It has had a proper cuddle. */
  onCuddle: () => void;
};
export function useTouch(o: Touching) {
  const now = useRef(o), [held, setHeld] = useState(false);
  now.current = o;
  const st = useRef({ on: false, still: 0, moved: 0, far: 0, x: 0, y: 0, count: 0, tummy: 0, held: false, beat: 0, beats: 0, where: "head" as "head" | "tummy", finger: new Vector3(), warm: 0 }).current;

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (!st.on) return;
      const step = Math.hypot(e.clientX - st.x, e.clientY - st.y), a = now.current.actor.current, p = now.current.at(e.clientX, e.clientY);
      st.moved += step;
      st.x = e.clientX;
      st.y = e.clientY;
      if (!a || !p) return;
      st.finger.copy(p);
      if (st.held || st.moved < STEADY) return; // once it has hold of you it comes along
      if ((st.far += step) < 90) return;
      st.far = 0;
      const n = st.count++, { asleep, free, burst, onCuddle, onHush } = now.current;
      if (n % 5 === 0) onCuddle();
      haptic("tick");
      if (asleep) { onHush(); a.touched("smug", 1500); a.boing(0.05); sound.purr(); if (n % 2) burst.current?.("heart", p, 1, 0.45); return; }
      st.where = p.y > a.crown() * 0.55 ? "head" : "tummy";
      if (st.where === "head") {
        a.lean(p);
        a.touched(n > 2 ? "love" : "smug", 1300);
        a.boing(n % 2 ? 0.07 : -0.09);
        burst.current?.("heart", p, 2, 0.8);
        sound.heart(n);
        sound.purr();
      } else {
        a.touched("laugh", 1000);
        a.wriggle(1);
        burst.current?.(n % 3 ? "star" : "heart", p, 2, 0.6);
        sound.giggle();
        if (free && !a.acting() && ++st.tummy >= 6) { st.tummy = 0; void a.act(GIGGLE); }
      }
    };
    const up = (e: PointerEvent) => {
      if (!st.on) return;
      const a = now.current.actor.current;
      st.on = false;
      a?.lean(null);
      if (st.held) {
        st.held = false;
        setHeld(false);
        a?.reach(null);
        a?.touched("happy", 1200);
        a?.boing(0.1);
      } else if (e.type === "pointerup" && st.moved < STEADY) now.current.onTap();
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    return () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); };
  }, [st]);

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), a = o.actor.current;
    if (a && st.on && !st.held && st.moved < STEADY && (st.still += d) > HOLD && !o.asleep && o.free && (!a.acting() || o.upset.current)) {
      st.held = true;
      st.beat = 0.25;
      st.beats = 0;
      setHeld(true);
      a.touched("wow", 450);
      sound.notice();
    }
    if (a && st.held) {
      if (!o.free) { st.held = false; setHeld(false); a.reach(null); }
      else {
        a.reach(st.finger);
        if ((st.beat -= d) < 0) {
          st.beat = BEAT;
          const n = st.beats++;
          a.touched(n < 1 ? "smile" : n % 4 === 3 ? "love" : "smug", BEAT * 1000 + 200);
          a.boing(0.04);
          haptic("double");
          sound.pulse();
          if (n % 2) o.burst.current?.("heart", v.copy(st.finger), 1, 0.5);
          if (n % 4 === 3) o.onCuddle();
        }
      }
    }
    st.warm += ((st.held ? 1 : 0) - st.warm) * Math.min(1, d * 4);
  });

  return {
    held, st,
    down: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      const p = o.at(e.clientX, e.clientY);
      if (p) st.finger.copy(p);
      Object.assign(st, { on: true, still: 0, moved: 0, far: 40, x: e.clientX, y: e.clientY });
      if (!o.asleep) o.actor.current?.boing(0.12);
      sound.tap();
    },
  };
}

/** The warmth of a paw in your hand: it beats. */
export function Warmth({ of }: { of: ReturnType<typeof useTouch>["st"] }) {
  const mesh = useRef<Mesh>(null), time = useMemo(() => ({ value: 0 }), []), much = useMemo(() => ({ value: 0 }), []);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, uniforms: { uT: time, uMuch: much }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uT, uMuch;
      void main(){
        float r = length(vUv - .5) * 2., glow = pow(max(0., 1. - r), 2.4);
        float ring = smoothstep(.09, 0., abs(r - uT * .95)) * (1. - uT) * .35;  // each beat goes out like a ripple
        gl_FragColor = vec4(vec3(1., .62, .38) * (glow * (.2 + .16 * exp(-uT * 5.)) + ring) * uMuch, 1.);
      }`,
  }), []);
  useFrame(({ camera }) => {
    const g = mesh.current!;
    g.visible = of.warm > 0.01;
    if (!g.visible) return;
    much.value = of.warm;
    time.value = 1 - Math.max(0, Math.min(1, of.beat / BEAT));
    g.position.copy(of.finger).lerp(camera.getWorldPosition(w), 0.04);
    g.quaternion.copy(camera.quaternion);
  });
  return <mesh ref={mesh} material={m as unknown as MeshBasicMaterial} visible={false} renderOrder={20}><planeGeometry args={[1.5, 1.5]} /></mesh>;
}
