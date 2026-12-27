/** The top of the home page: real Finiboos standing in the painted meadow, in the light of the hour, or on a plain colour around a pack. */
import { type ReactNode, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { type Group, type InstancedMesh, type Mesh, Object3D, type PerspectiveCamera } from "three";
import { PaintedMeadow } from "../three/PaintedMeadow";
import { FiniModel } from "../three/FiniModel";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import { PHASE_LIGHT, type DayPhase } from "../../lib/daylight";
import { landSound } from "../../lib/packSound";

export type Standing = {
  tokenId: number; x: number; z?: number; turn?: number;
  /** What to do over and over, instead of a hello and then quiet things. */
  clips?: string[];
  /** Tells two of the same Finiboo apart: one watching the pack, one jumping out of it. */
  key?: string;
  /** Steps out of the card behind it. */
  jump?: boolean;
  onPress?: () => void;
  /** One of a row to choose from: true steps forward into the light, false waits a little behind. */
  picked?: boolean;
};
/** Where the cast sits in the picture. `x`, `y`: shares of its width and height. `tall`: how much of the height a
 *  two-unit Finiboo fills. `across`: world width that must always fit. `at`: which spot in the meadow is in the middle. */
export type Aim = { x: number; y: number; tall: number; across?: number; at?: number };

/** Quiet things to do between hellos. */
const IDLES = ["fin_happy_idle2", "fin_neutral_idle2", "fin_happy_idle2", "fin_neutral_yawn"];
const HELLO_MS = 3600, IDLE_MS = 9000;

export default function HomeScene({ cast, phase, aim, plain = false, children }: { cast: Standing[]; phase: DayPhase; aim: Aim; /** No meadow: whatever colour the page is, shows through. */ plain?: boolean; children?: ReactNode }) {
  const light = PHASE_LIGHT[plain ? "day" : phase], dim = !plain && phase === "night" ? 0.7 : 1;
  const [box, onScreen] = useOnScreen();
  return (
    <div ref={box} style={{ position: "absolute", inset: 0 }}><Canvas shadows frameloop={onScreen ? "always" : "never"} dpr={[1, 1.75]} camera={{ fov: 30, position: [0, 1.15, 8] }} style={{ position: "absolute", inset: 0, touchAction: "pan-y" }}>
      <Framing {...aim} />
      {plain ? <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[60, 30]} /><shadowMaterial color="#1a0f4a" opacity={0.32} /></mesh>
        : <Suspense fallback={null}><Meadow phase={phase} /></Suspense>}
      <hemisphereLight args={["#eef6ff", light.bounce, 1.3 * dim]} />
      <directionalLight position={[-3, 6.5, 6]} intensity={1.95 * dim} color={light.key} />
      <directionalLight position={[4.5, 3.2, -3.5]} intensity={1.3} color={light.rim} />
      {cast.map((c) => (
        <ArenaErrorBoundary key={c.key ?? c.tokenId} fallback={null} resetKey={c.tokenId}>
          <Suspense fallback={null}><Someone {...c} /></Suspense>
        </ArenaErrorBoundary>
      ))}
      {children}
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

const JUMP = 0.62, SQUASH = 0.22;

function Someone({ tokenId, x, z = 0, turn = 0, clips, jump = false, onPress, picked }: Standing) {
  const [step, setStep] = useState(jump ? 0 : -1);
  const body = useRef<Group>(null), light = useRef<Mesh>(null), lean = useRef(0), since = useRef(jump && !matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 9), landed = useRef(false);
  useEffect(() => {
    const t = window.setTimeout(() => setStep((s) => s + 1), step < 0 || clips ? HELLO_MS : IDLE_MS);
    return () => window.clearTimeout(t);
  }, [step, clips]);
  useEffect(() => { if (picked) setStep(-1); }, [picked]); // a wave for whoever chose them
  useEffect(() => () => { document.body.style.cursor = ""; }, []);
  useLayoutEffect(() => { body.current!.traverse((m) => { m.castShadow = true; }); }, []);
  useFrame((_, dt) => {
    const g = body.current!, t = (since.current += Math.min(dt, 0.05)), u = Math.min(1, t / JUMP);
    if (u >= 1 && !landed.current) { landed.current = true; if (jump) landSound(); }
    // Out of the card in a hop, and knees bent on landing.
    const bend = Math.sin(Math.min(1, Math.max(0, t - JUMP) / SQUASH) * Math.PI) * 0.16, size = (0.2 + 0.8 * u) * (1 + lean.current * 0.12);
    lean.current += ((picked === undefined ? 0 : picked ? 1 : -0.6) - lean.current) * Math.min(1, dt * 9);
    if (light.current) light.current.scale.setScalar(Math.max(0.001, lean.current));
    g.position.set(x, (1 - u) * 0.5 + Math.sin(u * Math.PI) * 0.6, z - (1 - u) * 0.5 + lean.current * 0.35);
    g.rotation.y = turn;
    g.scale.set(size * (1 + bend * 0.6), size * (1 - bend), size * (1 + bend * 0.6));
  });
  return (
    <group ref={body} position={[x, 0, z]} rotation-y={turn} onClick={onPress && ((e) => { if (e.delta < 12) { e.stopPropagation(); onPress(); } })}
      onPointerOver={onPress && (() => { document.body.style.cursor = "pointer"; })} onPointerOut={onPress && (() => { document.body.style.cursor = ""; })}>
      {/* Something easy to press, whatever shape they are. It is never drawn. */}
      {onPress && <mesh position-y={1.05} visible={false}><boxGeometry args={[1.5, 2.3, 0.9]} /></mesh>}
      {picked !== undefined && <mesh ref={light} position-y={0.012} rotation-x={-Math.PI / 2} scale={0.001}><circleGeometry args={[0.85, 48]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.28} depthWrite={false} /></mesh>}
      <FiniModel tokenId={tokenId} mood="happy" clip={clips ? clips[(step + 1) % clips.length] : step < 0 ? "fin_neutral_wave" : IDLES[step % IDLES.length]} compact />
    </group>
  );
}

/** Keeps the cast the same size and in the same spot of the picture whatever the shape of the screen,
 *  and glides there when what matters changes. */
function Framing({ x, y, tall, across = 0, at = 0 }: Aim) {
  const { size } = useThree(), now = useRef<number[] | null>(null);
  useFrame(({ camera }, dt) => {
    const c = camera as PerspectiveCamera, want = [x, y, Math.max(2 / tall, across / (size.width / size.height)), at];
    const k = now.current ? 1 - Math.exp(-5 * Math.min(dt, 0.1)) : 1, was = now.current ?? want;
    const [px, py, high, mid] = (now.current = want.map((w, i) => was[i] + (w - was[i]) * k));
    c.position.set(mid, 1.15, 8);
    c.lookAt(mid, 0.95, 0);
    c.fov = (2 * Math.atan(high / 2 / 8) * 180) / Math.PI;
    c.setViewOffset(size.width, size.height, (0.5 - px) * size.width, (0.5 - py) * size.height, size.width, size.height);
    c.updateProjectionMatrix();
  });
  return null;
}
