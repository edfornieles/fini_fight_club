/** A rainy day with your Fini: it stands under a big leaf, catches a drip, and every so often can't resist the puddle.
 *  Tap the puddle and it goes at once. */
import { type MutableRefObject, useCallback, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type Mesh, Vector3, Vector4 } from "three";
import { Leaf, type LeafPose, Rain, type SplashApi } from "../../../src/components/three/weather/Rain";
import type { DayPhase } from "../../../src/lib/daylight";
import type { ActorApi, OnMove } from "./Actor";
import { LEAF, PUDDLE } from "./clips";
import { haptic } from "./native";
import { rainfall, sound } from "./sound";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const FIRST = 7, AGAIN = 16; // seconds between puddles
const v = new Vector3(), paw = new Vector3();

export function RainLife({ actor, phase, holding, still, living }: {
  actor: MutableRefObject<ActorApi | null>; phase: DayPhase;
  /** Holding the leaf. Otherwise its paws are busy, and the leaf stands in the grass beside it. */
  holding: boolean;
  /** Stay put: someone is talking to it. */
  still: boolean;
  living: MutableRefObject<OnMove>;
}) {
  const quiet = useMemo(calm, []), time = useMemo(() => ({ value: 0 }), []), shelter = useMemo(() => new Vector4(0, 9, 0, 0), []);
  const splash = useRef<SplashApi>(null), drip = useRef<Mesh>(null);
  const leaf = useRef<LeafPose>({ grip: new Vector3(-0.5, 0.8, 0.1), over: new Vector3(0.4, 1.3, 0.05), radius: 1, shown: false });
  const st = useRef({ wait: FIRST, jumping: false, drip: -1, planted: 0 }).current;

  useEffect(rainfall, []);
  const jump = useCallback(() => {
    const a = actor.current;
    if (!a || st.jumping || !holding) return;
    st.jumping = true;
    void a.act(PUDDLE.clip).then(() => { st.jumping = false; st.wait = AGAIN + Math.random() * 8; });
  }, [actor, holding, st]);

  // Faces, splashes and sounds land on the beats of the move being played.
  living.current = (clip, from, to) => {
    const a = actor.current, on = (t: number) => (to >= from ? from < t && t <= to : from < t || t <= to);
    if (!a) return;
    if (clip === LEAF.clip) {
      if (on(LEAF.up)) a.face("open", 950);
      if (on(LEAF.drip)) st.drip = 0;
      if (on(LEAF.plip)) {
        a.face("laugh", 1050);
        a.boing(-0.06);
        if (a.paw("L", paw)) splash.current?.(paw, 0.12);
        sound.plip();
      }
    } else if (clip === PUDDLE.clip) {
      const at = (x: number) => v.set(x, 0.02, PUDDLE.reach * a.size());
      if (on(PUDDLE.spots)) a.face("wow", 800);
      if (on(PUDDLE.go)) { a.face("thrilled", 620); sound.swish(); }
      if (on(PUDDLE.land)) { splash.current?.(at(0), 1); a.face("laugh", 1900); a.boing(-0.22); sound.splash(1); haptic("heavy"); }
      PUDDLE.stomps.forEach((t, i) => { if (on(t)) { splash.current?.(at(i % 2 ? -0.12 : 0.12), 0.45); a.boing(-0.07); sound.splash(0.4); haptic("tick"); } });
      if (on(PUDDLE.proud)) { a.face("thrilled", 1100); sound.cheer(); }
      if (on(PUDDLE.home)) { a.boing(-0.12); sound.tap(); }
    }
  };

  useFrame((_, dt) => {
    const a = actor.current, d = Math.min(dt, 0.05), l = leaf.current;
    if (!a || !a.paw("R", paw)) { l.shown = false; return; }
    l.shown = true;
    const tall = a.top(v).y; // its height standing, hat and all
    st.planted += ((holding ? 0 : 1) - st.planted) * Math.min(1, d * 5);
    const p = st.planted;
    l.grip.set(paw.x * (1 - p) - 1.02 * p, paw.y * (1 - p) + 0.22 * p, paw.z * (1 - p) - 0.75 * p);
    // Held: above its head and centred over it, however tall it is and wherever the paw goes.
    const size = a.size(), above = Math.max(0.75, tall - 0.76 * size) + 0.29;
    l.over.set((0.42 * size) * (1 - p) + 0.12 * p, above * (1 - p) + 1.75 * p, 0.02);
    l.over.y = Math.max(l.over.y, (a.crown() + 0.34 - l.grip.y) * (1 - p)); // a head coming up lifts the leaf before it bumps it
    l.radius = Math.max(0.98, Math.min(1.12, a.half() + 0.22)) * (1 - 0.16 * p);

    if (st.drip >= 0) { // the one it catches
      const long = LEAF.plip - LEAF.drip;
      st.drip += d;
      const u = st.drip / long;
      if (u >= 1 || !holding || !a.paw("L", paw)) st.drip = -1;
      else {
        drip.current!.position.set(paw.x, shelter.y - 0.25 + (paw.y - shelter.y + 0.25) * u * u, paw.z + 0.04);
        drip.current!.scale.set(1, 1 + u * 1.1, 1);
      }
    }
    drip.current!.visible = st.drip >= 0;

    if (!holding || still || quiet || st.jumping) return;
    st.wait -= d;
    if (st.wait < 0) jump();
  });
  return (
    <>
      <Rain ref={splash} phase={phase} shelter={shelter} time={time} calm={quiet} puddle={{ at: [0, 0.78], size: [2.2, 1.2] }} onPuddle={jump} />
      <Leaf pose={leaf} shelter={shelter} time={time} phase={phase} />
      <mesh ref={drip} visible={false} raycast={() => null} renderOrder={5}><sphereGeometry args={[0.02, 12, 10]} /><meshBasicMaterial color="#f4fbff" toneMapped={false} fog={false} /></mesh>
    </>
  );
}
