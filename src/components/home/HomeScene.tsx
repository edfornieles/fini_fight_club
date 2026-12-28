/** The top of the home page: real Finiboos standing in the painted meadow, in the light of the hour, or on a plain colour around a pack. */
import { lazy, type ReactNode, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { type Group, type InstancedMesh, type Mesh, Object3D, type PerspectiveCamera, Vector3 } from "three";
import { PaintedMeadow } from "../three/PaintedMeadow";
import { CupWorld, type World } from "../three/CupWorld";
import type { LandName } from "../three/landscapes/scenes";
import { FiniModel } from "../three/FiniModel";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import type { FaceExpression } from "../../lib/finiFaceMood";
import { HELLO_MS, IDLES } from "./idles";
import { knownOutline } from "../../lib/finiFit";
import { useOnScreen } from "../../hooks/useOnScreen";
import { type DayPart, isDark, partLight } from "../../lib/dayparts";

export type Standing = {
  tokenId: number; x: number; z?: number; /** Off the ground, on something. */ y?: number; /** How much of that height there is right now, 0 to 1, while it is still growing. */ lift?: () => number; turn?: number;
  /** What to do over and over, instead of a hello and then quiet things. */
  clips?: string[];
  /** The face they hold, instead of their own happy one. */
  face?: FaceExpression;
  /** Tells it apart from the same Finiboo standing elsewhere: one watching the pack, one chosen from it. */
  key?: string;
  onPress?: () => void;
  /** One of a row to choose from: true steps forward into the light, false waits a little behind. */
  picked?: boolean;
};
/** Where the cast sits in the picture. `x`, `y`: shares of its width and height. `tall`: how much of the height a
 *  two-unit Finiboo fills. `across`: world width that must always fit. `at`: which spot in the meadow is in the middle. */
export type Aim = { x: number; y: number; tall: number; across?: number; at?: number };

/** Fetched only for those who live in a city. */
const Landscape = lazy(() => import("../three/landscapes/Landscape").then((m) => ({ default: m.Landscape })));
const IDLE_MS = 9000;

export default function HomeScene({ cast, phase, aim, plain = false, world, land, children }: { cast: Standing[]; phase: DayPart; /** A game's own world instead of the meadow. */ world?: World; /** The painted city they live in, instead of the meadow. */ land?: LandName | null; aim: Aim; /** No meadow: whatever colour the page is, shows through. */ plain?: boolean; children?: ReactNode }) {
  const light = partLight(plain ? "day" : phase), dim = !plain && isDark(phase) ? 0.7 : 1;
  const [box, onScreen] = useOnScreen(), alone = cast.length === 1 && !cast[0].onPress && !cast[0].clips ? cast[0] : null;
  return (
    <div ref={box} className="home-scene" style={{ position: "absolute", inset: 0 }}><Canvas shadows gl={{ stencil: true }} frameloop={onScreen ? "always" : "never"} dpr={[1, 1.75]} camera={{ fov: 30, position: [0, 1.15, 8] }} style={{ position: "absolute", inset: 0, touchAction: "pan-y" }}>
      <Framing {...aim} />
      {plain ? <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[60, 30]} /><shadowMaterial color="#1a0f4a" opacity={0.32} /></mesh>
        : <Suspense fallback={null}>{land && !world ? <Landscape name={land} phase={phase} light /> : <Meadow phase={phase} world={world} />}</Suspense>}
      <hemisphereLight args={["#eef6ff", light.bounce, 1.3 * dim]} />
      <directionalLight position={[-3, 6.5, 6]} intensity={1.95 * dim} color={light.key} />
      <directionalLight position={[4.5, 3.2, -3.5]} intensity={1.3} color={light.rim} />
      {cast.map((c) => (
        <ArenaErrorBoundary key={c.key ?? c.tokenId} fallback={null} resetKey={c.tokenId}>
          <Suspense fallback={null}><Someone {...c} measured={c === alone} /></Suspense>
        </ArenaErrorBoundary>
      ))}
      {alone && <Crown {...alone} />}
      {children}
    </Canvas></div>
  );
}

/** The nearest flowers are only big blobs from here, so they stay out of the picture. */
function Meadow({ phase, world }: { phase: DayPart; world?: World }) {
  const all = useRef<Group>(null);
  useLayoutEffect(() => {
    const o = new Object3D();
    all.current!.traverse((m) => {
      const f = m as InstancedMesh;
      if (!f.isInstancedMesh || f.geometry.type !== "CircleGeometry") return;
      for (let i = 0; i < f.count; i++) { f.getMatrixAt(i, o.matrix); if (o.matrix.elements[14] > 1.2) f.setMatrixAt(i, o.matrix.makeScale(0, 0, 0)); }
      f.instanceMatrix.needsUpdate = true;
    });
  }, [phase, world]);
  return <group ref={all}>{world ? <CupWorld tier={world} phase={phase} light /> : <PaintedMeadow phase={phase} light />}</group>;
}

function Someone({ tokenId, x, y = 0, lift, z = 0, turn = 0, clips, face, onPress, picked, measured }: Standing & { measured: boolean }) {
  const [step, setStep] = useState(-1);
  // Standing and breathing is enough for anyone who has asked for less movement.
  const still = useMemo(() => matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const body = useRef<Group>(null), light = useRef<Mesh>(null), lean = useRef(0);
  useEffect(() => {
    const t = window.setTimeout(() => setStep((s) => s + 1), step < 0 || clips ? HELLO_MS : IDLE_MS);
    return () => window.clearTimeout(t);
  }, [step, clips]);
  useEffect(() => { if (picked) setStep(-1); }, [picked]); // a wave for whoever chose them
  useEffect(() => () => { document.body.style.cursor = ""; }, []);
  useLayoutEffect(() => { body.current!.traverse((m) => { m.castShadow = true; }); }, []);
  useFrame((_, dt) => {
    const g = body.current!;
    lean.current += ((picked === undefined ? 0 : picked ? 1 : -0.6) - lean.current) * Math.min(1, Math.min(dt, 0.05) * 9);
    if (light.current) light.current.scale.setScalar(Math.max(0.001, lean.current));
    g.position.set(x, lift ? y * lift() : y, z + lean.current * 0.35);
    g.rotation.y = turn;
    g.scale.setScalar(1 + lean.current * 0.12);
  });
  return (
    <group ref={body} position={[x, lift ? 0 : y, z]} rotation-y={turn} onClick={onPress && ((e) => { if (e.delta < 12) { e.stopPropagation(); onPress(); } })}
      onPointerOver={onPress && (() => { document.body.style.cursor = "pointer"; })} onPointerOut={onPress && (() => { document.body.style.cursor = ""; })}>
      {/* Something easy to press, whatever shape they are. It is never drawn. */}
      {onPress && <mesh position-y={1.05} visible={false}><boxGeometry args={[1.5, 2.3, 0.9]} /></mesh>}
      {picked !== undefined && <mesh ref={light} position-y={0.012} rotation-x={-Math.PI / 2} scale={0.001}><circleGeometry args={[0.85, 48]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.28} depthWrite={false} /></mesh>}
      <FiniModel tokenId={tokenId} mood="happy" face={face} clip={still ? "fin_neutral_idle" : clips ? clips[(step + 1) % clips.length] : step < 0 ? "fin_neutral_wave" : IDLES[step % IDLES.length]} compact fit={measured && "measure"} />
    </group>
  );
}

/** Tells the page (--head) how far down the picture the top of their head is, hat and all, for when a keyboard leaves little room. */
function Crown({ tokenId, x, y = 0, z = 0 }: Standing) {
  const canvas = useThree((s) => s.gl.domElement), top = useRef<{ of: number; y: number } | null>(null), at = useRef(new Vector3()), was = useRef("");
  useFrame(({ camera, size }) => {
    if (top.current?.of !== tokenId) {
      const points = knownOutline(tokenId);
      if (!points?.length) return;
      top.current = { of: tokenId, y: points.reduce((high, p) => Math.max(high, p.y), 0) };
    }
    const head = `${Math.round((1 - at.current.set(x, y + top.current.y, z).project(camera).y) * 0.5 * size.height)}px`;
    if (head === was.current) return;
    was.current = head;
    canvas.closest<HTMLElement>(".home-hero")?.style.setProperty("--head", head);
  });
  return null;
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
