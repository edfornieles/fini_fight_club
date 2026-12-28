/** The same Finiboos drawn twice: as wires and bones left of a line of light, and painted, in their meadow, right of it. */
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending, type Bone, BufferAttribute, BufferGeometry, CanvasTexture, DynamicDrawUsage, type Group, LineBasicMaterial, LineSegments,
  MeshBasicMaterial, type Object3D, OrthographicCamera, type PerspectiveCamera, Points, PointsMaterial, Scene, Vector3,
} from "three";
import { FiniModel } from "../three/FiniModel";
import { PaintedMeadow } from "../three/PaintedMeadow";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import { useNarrow } from "../../hooks/useNarrow";
import { useOnScreen } from "../../hooks/useOnScreen";
import { currentPhase, PHASE_LIGHT } from "../../lib/daylight";

type Dancer = { id: number; x: number; z: number; turn: number; clip: string };
const EMBER: Dancer = { id: 1095, x: 0, z: 0.3, turn: 0, clip: "fin_dance" };
const CAST: Dancer[] = [
  { id: 1034, x: -1.7, z: -0.2, turn: 0.2, clip: "fin_happy_jumpwave" }, EMBER, { id: 1004, x: 1.7, z: -0.2, turn: -0.2, clip: "fin_superhappy_jumpwave" },
];
const WIRE = "#a996ff", BONE = "#ffd95f", DARK = "#1d1730"; // the last two: --fb-star, --fb-club
/** How long the line keeps following after a finger or mouse stops. */
const FOLLOW_MS = 1400;

/** Where the line is, as a share of the width; `hand` is where someone wants it. */
type Line = { at: number; hand: number; until: number };
type Rigs = MutableRefObject<Map<number, Object3D>>;

export default function MakersScene() {
  const narrow = useNarrow(), phase = currentPhase(), light = PHASE_LIGHT[phase], dim = phase === "night" ? 0.7 : 1;
  const [box, onScreen] = useOnScreen();
  const beam = useRef<HTMLDivElement>(null), line = useRef<Line>({ at: 0.5, hand: 0.5, until: 0 }), rigs = useRef(new Map<number, Object3D>());
  return (
    <div ref={box} className="makers__scene" onPointerMove={(e) => {
      const r = e.currentTarget.getBoundingClientRect();
      line.current.hand = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      line.current.until = performance.now() + FOLLOW_MS;
    }}>
      <Canvas shadows frameloop={onScreen ? "always" : "never"} dpr={[1, 1.75]} gl={{ alpha: true }} camera={{ fov: 30, position: [0, 1.5, 9] }} style={{ touchAction: "pan-y" }}>
        <Framing across={narrow ? 2.7 : 5.5} />
        <Suspense fallback={null}><PaintedMeadow phase={phase} light /></Suspense>
        <hemisphereLight args={["#eef6ff", light.bounce, 1.3 * dim]} />
        <directionalLight position={[-3, 6.5, 6]} intensity={1.95 * dim} color={light.key} />
        <directionalLight position={[4.5, 3.2, -3.5]} intensity={1.3} color={light.rim} />
        {(narrow ? [EMBER] : CAST).map((d) => (
          <ArenaErrorBoundary key={d.id}><Suspense fallback={null}><Someone {...d} rigs={rigs} /></Suspense></ArenaErrorBoundary>
        ))}
        <Reveal line={line} beam={beam} rigs={rigs} />
      </Canvas>
      <div ref={beam} className="makers__beam" />
    </div>
  );
}

function Someone({ id, x, z, turn, clip, rigs }: Dancer & { rigs: Rigs }) {
  const body = useRef<Group>(null), rig = useRef<Object3D | null>(null);
  useLayoutEffect(() => { body.current!.traverse((m) => { m.castShadow = true; }); }, []);
  useEffect(() => {
    const all = rigs.current;
    all.set(id, rig.current!);
    return () => { all.delete(id); };
  }, [id, rigs]);
  return <group ref={body} name="finiboo" position={[x, 0, z]} rotation-y={turn}><FiniModel tokenId={id} mood="happy" clip={clip} compact rigRef={rig} /></group>;
}

function Framing({ across }: { across: number }) {
  const { size, camera } = useThree();
  useLayoutEffect(() => {
    const c = camera as PerspectiveCamera, high = Math.max(3, across / (size.width / size.height));
    c.fov = (2 * Math.atan(high / 2 / 9) * 180) / Math.PI;
    c.lookAt(0, 1.2, 0);
    c.updateProjectionMatrix();
  }, [size, camera, across]);
  return null;
}

const MAX_BONES = 300, SPARKS = 70;

/** A soft round dot, for joints and sparks. */
function dot() {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d")!, glow = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  glow.addColorStop(0, "#fff"); glow.addColorStop(0.45, "#fff"); glow.addColorStop(1, "#fff0");
  g.fillStyle = glow;
  g.fillRect(0, 0, 32, 32);
  return new CanvasTexture(c);
}
const moving = (n: number) => new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage));

/** Lines on the floor, two thirds of a unit apart. They stop short of the camera. */
function squares() {
  const at: number[] = [], far = -20, near = 7, side = 20, step = 2 / 3;
  for (let x = -side; x <= side; x += step) at.push(x, 0, far, x, 0, near);
  for (let z = far; z <= near; z += step) at.push(-side, 0, z, side, 0, z);
  return new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
}

/** Everything that is only ever seen on the dark side, and the sparks. */
function workshop() {
  const round = dot();
  const solid = new MeshBasicMaterial({ color: DARK, fog: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const wire = new MeshBasicMaterial({ color: WIRE, fog: false, wireframe: true, transparent: true, opacity: 0.55 });
  const bones = new LineSegments(moving(MAX_BONES * 2), new LineBasicMaterial({ color: BONE, depthTest: false, transparent: true }));
  const joints = new Points(moving(MAX_BONES), new PointsMaterial({ color: BONE, map: round, size: 9, sizeAttenuation: false, depthTest: false, transparent: true }));
  const sparks = new Points(moving(SPARKS), new PointsMaterial({ color: "#fff0b8", map: round, size: 7, sizeAttenuation: false, depthTest: false, transparent: true, blending: AdditiveBlending }));
  const grid = new LineSegments(squares(), new LineBasicMaterial({ color: "#43386f" }));
  for (const o of [bones, joints, sparks]) o.frustumCulled = false;
  return {
    solid, wire, bones, joints, sparks,
    floor: new Scene().add(grid), inside: new Scene().add(bones, joints), front: new Scene().add(sparks), flat: new OrthographicCamera(0, 1, 1, 0, -1, 1),
    drift: Array.from({ length: SPARKS }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0 })),
    dispose: () => [solid, wire, round, grid.material, grid.geometry, bones.material, joints.material, sparks.material, bones.geometry, joints.geometry, sparks.geometry].forEach((d) => d.dispose()),
  };
}
type Workshop = ReturnType<typeof workshop>;

/** Takes over the drawing. The painted side first, then everyone again in the dark, as wires with their bones showing. */
function Reveal({ line, beam, rigs }: { line: MutableRefObject<Line>; beam: RefObject<HTMLDivElement>; rigs: Rigs }) {
  const w = useMemo(workshop, []), still = useMemo(() => matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  useEffect(() => () => w.dispose(), [w]);
  useFrame(({ gl, scene, camera, size: { width: W, height: H }, clock }, delta) => {
    const l = line.current, dt = Math.min(delta, 0.05), held = performance.now() < l.until;
    const want = held ? l.hand : still ? 0.5 : 0.5 + 0.38 * Math.sin(clock.elapsedTime * 0.55 + 0.4);
    l.at += (want - l.at) * (1 - Math.exp(-dt * (held ? 12 : 2.5)));
    const x = Math.round(l.at * W);
    if (beam.current) beam.current.style.transform = `translateX(${x}px)`;

    gl.autoClear = false;
    gl.setScissorTest(false);
    gl.setClearColor(0, 0);
    gl.clear();
    gl.setScissorTest(true);
    if (x < W) {
      gl.setScissor(x, 0, W - x, H);
      gl.shadowMap.autoUpdate = true;
      gl.render(scene, camera);
    }
    if (x > 0) {
      gl.setScissor(0, 0, x, H);
      gl.shadowMap.autoUpdate = false;
      gl.render(w.floor, camera);
      const { background } = scene, meadow = scene.children.filter((o) => o.name !== "finiboo" && o.visible);
      scene.background = null;
      for (const o of meadow) o.visible = false;
      for (const m of [w.solid, w.wire]) { scene.overrideMaterial = m; gl.render(scene, camera); }
      scene.overrideMaterial = null;
      scene.background = background;
      for (const o of meadow) o.visible = true;
      showBones(w, rigs.current);
      gl.render(w.inside, camera);
    }
    gl.setScissorTest(false);
    if (still) return;
    fly(w, x, H, dt);
    w.flat.right = W;
    w.flat.top = H;
    w.flat.updateProjectionMatrix();
    gl.render(w.front, w.flat);
  }, 1);
  return null;
}

const from = new Vector3(), to = new Vector3();
function showBones(w: Workshop, rigs: Map<number, Object3D>) {
  const lines = w.bones.geometry.attributes.position as BufferAttribute, dots = w.joints.geometry.attributes.position as BufferAttribute;
  let n = 0, k = 0;
  rigs.forEach((rig) => rig.traverse((o) => {
    // Only the skeleton: the rig also has handles for the face, which sit off to one side.
    if (!(o as Bone).isBone || !o.name.startsWith("Fin_Bone") || k >= MAX_BONES) return;
    to.setFromMatrixPosition(o.matrixWorld);
    dots.setXYZ(k++, to.x, to.y, to.z);
    if (!o.parent?.name.startsWith("Fin_Bone")) return;
    from.setFromMatrixPosition(o.parent.matrixWorld);
    lines.setXYZ(n++, from.x, from.y, from.z);
    lines.setXYZ(n++, to.x, to.y, to.z);
  }));
  lines.needsUpdate = dots.needsUpdate = true;
  w.bones.geometry.setDrawRange(0, n);
  w.joints.geometry.setDrawRange(0, k);
}

/** Sparks come off the line and drift up. */
function fly(w: Workshop, x: number, high: number, dt: number) {
  const at = w.sparks.geometry.attributes.position as BufferAttribute;
  w.drift.forEach((s, i) => {
    s.life -= dt;
    if (s.life <= 0) Object.assign(s, { x, y: Math.random() * high, vx: (Math.random() - 0.5) * 70, vy: 20 + Math.random() * 60, life: 0.3 + Math.random() * 1.1 });
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    at.setXYZ(i, s.x, s.y, 0);
  });
  at.needsUpdate = true;
}
