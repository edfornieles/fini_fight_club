/** A rainy day with your Fini: it stands under a big leaf, catches a drip, and every so often can't resist the puddle.
 *  Tap the puddle and it goes at once. */
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type Mesh, Vector3, Vector4 } from "three";
import { Leaf, type LeafPose, Rain, type SplashApi } from "../../../src/components/three/weather/Rain";
import { Blooms } from "../../../src/components/three/weather/AtLast";
import { ATLAST, FEDUP, LEAF, PUDDLE, ROLL } from "./clips";
import { haptic } from "./native";
import { calm, isParty, type Life, partyBeats } from "./life";
import { ambience, sound } from "./sound";

const FIRST = 7, AGAIN = 16; // seconds between puddles
const v = new Vector3(), paw = new Vector3();

export function RainLife(life: Life) {
  const { actor, phase, holding, tucked, still, living, spell } = life, party = isParty(spell);
  const quiet = useMemo(calm, []), time = useMemo(() => ({ value: 0 }), []), shelter = useMemo(() => new Vector4(0, 9, 0, 0), []);
  const splash = useRef<SplashApi>(null), drip = useRef<Mesh>(null);
  const leaf = useRef<LeafPose>({ grip: new Vector3(-0.5, 0.8, 0.1), over: new Vector3(0.4, 1.3, 0.05), radius: 1, shown: false });
  const st = useRef({ wait: party ? 1.2 : spell === "long" ? FIRST * 2 : FIRST, jumping: false, party, out: false, turn: 0, drip: -1, planted: 0 }).current;

  useEffect(() => ambience("rain"), []);
  const play = useCallback((clip: string) => {
    const a = actor.current;
    if (!a || st.jumping || !holding) return;
    st.jumping = true;
    st.out = clip === ATLAST.clip || clip === ROLL.clip; // the leaf is for keeping dry, and nobody wants to be dry
    void a.act(clip, 1, clip === ROLL.clip ? ROLL.secs : undefined).then(() => { st.jumping = st.out = false; st.wait = (st.party ? 4 : AGAIN) + Math.random() * 8; st.party = false; });
  }, [actor, holding, st]);
  const jump = useCallback(() => play(PUDDLE.clip), [play]);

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
    } else if (clip === FEDUP.clip) {
      if (on(0.1)) a.face("sad", 1200);
      if (on(FEDUP.looks)) a.face("calm", 800);
      if (on(FEDUP.breath)) a.face("open", 480);
      if (on(FEDUP.sigh)) { a.face("sad", 850); a.boing(-0.08); sound.sigh(); }
      if (on(FEDUP.huffs)) a.face("cross", 1450);
      FEDUP.taps.forEach((t) => { if (on(t)) { splash.current?.(v.set(-0.16, 0.02, 0.3), 0.16); sound.plip(); } });
      if (on(FEDUP.gives)) a.face("sad", 900);
    } else if (clip === ATLAST.clip) partyBeats(life, on);
    else if (clip === ROLL.clip) { // who needs a leaf
      if (on(0.05)) a.face("thrilled", 1900);
      ROLL.splashes.forEach((t, i) => { if (on(t) && a.paw(i % 2 ? "L" : "R", paw)) { splash.current?.(v.set(paw.x, 0.02, paw.z + 0.15), 0.4 + (i % 3) * 0.15); sound.splash(0.5); haptic("tick"); if (i % 2) { a.face("laugh", 1500); sound.giggle(); } } });
      if (on(ROLL.gets)) { a.face("love", 1200); sound.heart(4); }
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
    st.planted += ((holding && !st.out ? 0 : 1) - st.planted) * Math.min(1, d * 5);
    const p = st.planted;
    l.grip.set(paw.x * (1 - p) - 1.02 * p, paw.y * (1 - p) + 0.22 * p, paw.z * (1 - p) - 0.75 * p);
    // Held: above its head and centred over it, however tall it is and wherever the paw goes.
    const size = a.size(), above = Math.max(0.75, tall - 0.76 * size) + 0.29;
    l.over.set((0.42 * size) * (1 - p) + 0.12 * p, above * (1 - p) + 1.75 * p, 0.02);
    l.over.y = Math.max(l.over.y, (a.crown() + 0.34 - l.grip.y) * (1 - p)); // a head coming up lifts the leaf before it bumps it
    l.radius = Math.max(0.98, Math.min(1.12, a.half() + 0.22)) * (1 - 0.16 * p);

    if (tucked) { l.grip.set(-1.05, 0.3, -0.45); l.over.set(1.05, a.crown() + 0.12, 0.35); l.radius = 1.32; }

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
    if (st.wait < 0) play(st.party ? ATLAST.clip : spell !== "long" && st.turn++ % 2 ? ROLL.clip : PUDDLE.clip);
  });
  return (
    <>
      <Rain ref={splash} phase={phase} shelter={shelter} time={time} calm={quiet} puddle={{ at: [0, 0.78], size: [2.2, 1.2] }} onPuddle={jump} />
      {party && <Blooms time={time} />}
      <Leaf pose={leaf} shelter={shelter} time={time} phase={phase} />
      <mesh ref={drip} visible={false} raycast={() => null} renderOrder={5}><sphereGeometry args={[0.02, 12, 10]} /><meshBasicMaterial color="#f4fbff" toneMapped={false} fog={false} /></mesh>
    </>
  );
}
