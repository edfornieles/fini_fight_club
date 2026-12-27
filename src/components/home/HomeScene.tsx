/** The top of the home page: real Finiboos standing in the painted meadow, in the light of the hour. */
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { type Group, type InstancedMesh, Object3D, type PerspectiveCamera } from "three";
import { PaintedMeadow } from "../three/PaintedMeadow";
import { FiniModel } from "../three/FiniModel";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import { PHASE_LIGHT, type DayPhase } from "../../lib/daylight";

export type Standing = { tokenId: number; x: number; z?: number; turn?: number; clip?: string };

/** Quiet things to do between hellos. */
const IDLES = ["fin_happy_idle2", "fin_neutral_idle2", "fin_happy_idle2", "fin_neutral_yawn"];
const HELLO_MS = 3600, IDLE_MS = 9000;

export default function HomeScene({ cast, phase, aim }: { cast: Standing[]; phase: DayPhase; /** Where the cast sits in the picture, as shares of its width and height. */ aim: { x: number; y: number; tall: number; across?: number } }) {
  const light = PHASE_LIGHT[phase], dim = phase === "night" ? 0.7 : 1;
  const [box, onScreen] = useOnScreen();
  return (
    <div ref={box} style={{ position: "absolute", inset: 0 }}><Canvas shadows frameloop={onScreen ? "always" : "never"} dpr={[1, 1.75]} camera={{ fov: 30, position: [0, 1.15, 8] }} style={{ position: "absolute", inset: 0 }}>
      <Framing {...aim} />
      <Meadow phase={phase} />
      <hemisphereLight args={["#eef6ff", light.bounce, 1.3 * dim]} />
      <directionalLight position={[-3, 6.5, 6]} intensity={1.95 * dim} color={light.key} />
      <directionalLight position={[4.5, 3.2, -3.5]} intensity={1.3} color={light.rim} />
      {cast.map((c) => (
        <ArenaErrorBoundary key={c.tokenId} fallback={null} resetKey={c.tokenId}>
          <Suspense fallback={null}><Someone {...c} /></Suspense>
        </ArenaErrorBoundary>
      ))}
    </Canvas></div>
  );
}

/** The nearest flowers are only big blobs from here, so they stay out of the picture. */
function Meadow({ phase }: { phase: DayPhase }) {
  const all = useRef<Group>(null);
  useLayoutEffect(() => {
    const o = new Object3D();
    all.current!.traverse((m) => {
      const f = m as InstancedMesh;
      if (!f.isInstancedMesh || f.geometry.type !== "CircleGeometry") return;
      for (let i = 0; i < f.count; i++) { f.getMatrixAt(i, o.matrix); if (o.matrix.elements[14] > 1.2) f.setMatrixAt(i, o.matrix.makeScale(0, 0, 0)); }
      f.instanceMatrix.needsUpdate = true;
    });
  }, [phase]);
  return <group ref={all}><PaintedMeadow phase={phase} light /></group>;
}

/** Nothing is drawn while the picture is scrolled away. */
function useOnScreen() {
  const box = useRef<HTMLDivElement>(null), [on, setOn] = useState(true);
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setOn(e.isIntersecting));
    seen.observe(box.current!);
    return () => seen.disconnect();
  }, []);
  return [box, on] as const;
}

function Someone({ tokenId, x, z = 0, turn = 0, clip }: Standing) {
  const [step, setStep] = useState(-1);
  useEffect(() => {
    if (clip) return;
    const t = window.setTimeout(() => setStep((s) => s + 1), step < 0 ? HELLO_MS : IDLE_MS);
    return () => window.clearTimeout(t);
  }, [step, clip]);
  const shadow = useMemo(() => (o: { traverse: (f: (m: { castShadow?: boolean }) => void) => void } | null) => o?.traverse((m) => { m.castShadow = true; }), []);
  return (
    <group ref={shadow} position={[x, 0, z]} rotation-y={turn}>
      <FiniModel tokenId={tokenId} mood="happy" clip={clip ?? (step < 0 ? "fin_neutral_wave" : IDLES[step % IDLES.length])} compact />
    </group>
  );
}

/** Keeps the cast the same size and in the same spot of the picture whatever the shape of the screen.
 *  `tall`: how much of the height a two-unit Finiboo fills. `across`: world width that must always fit. */
function Framing({ x, y, tall, across = 0 }: { x: number; y: number; tall: number; across?: number }) {
  const { size } = useThree();
  useFrame(({ camera }) => {
    const c = camera as PerspectiveCamera, high = Math.max(2 / tall, across / (size.width / size.height));
    c.position.set(0, 1.15, 8);
    c.lookAt(0, 0.95, 0);
    c.fov = (2 * Math.atan(high / 2 / 8) * 180) / Math.PI;
    c.setViewOffset(size.width, size.height, (0.5 - x) * size.width, (0.5 - y) * size.height, size.width, size.height);
    c.updateProjectionMatrix();
  });
  return null;
}
