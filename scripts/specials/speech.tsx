/** The film on Marxboo's banner: he talks to a crowd, on red. One picture that never cuts, and goes round without a seam:
 *  everything in it repeats after LOOP seconds, the length of his speech (fin_custom_speech).
 *  window.step(seconds) draws one moment. In the address: tall (the phone's picture), layer=all | crowd | him.
 *  He and the crowd can be drawn in different places and laid over each other, because his model may not be in the store yet
 *  and only GitHub can reach the whole cast. So nobody stands in front of him. See README.md. */
import { Suspense, useEffect, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import { useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { AnimationMixer, BoxGeometry, Color, type Group, type Mesh, type Object3D, type PerspectiveCamera, Quaternion, Vector3 } from "three";
import { FiniModel } from "../../src/components/three/FiniModel";
import { FINI_ANIMATIONS_URL } from "../../src/lib/finiAssets";
import { applyMoodFace, type FaceShape } from "../../src/lib/finiFaceMood";
import { Painting, ramp, type V3 } from "../../src/components/three/paintKit";
import { createRng } from "../../src/game/rng";

const ask = new URLSearchParams(location.search), tall = ask.has("tall"), layer = (ask.get("layer") ?? "all") as "all" | "crowd" | "him";
const LOOP = 8.2, ROUND = (Math.PI * 2) / LOOP;
/** The moments of his speech, in seconds: three thumps, then the paw at the sky. */
const THUMPS = [3.47, 3.93, 4.4], PAW = 6.33;
const RED = "#d3202f";
const CRATE = 1.1, BIG = 1.42, IDLE = 7.96; // how long fin_happy_idle lasts
const ease = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
/** Seconds since a moment, going round. */
const since = (moment: number, t: number) => (((t - moment) % LOOP) + LOOP) % LOOP;

/** The working dogs stand nearest: a chimney sweep, miners, the foreman, the ones in braces. Then their friends. */
const FACES = [3940, 2881, 3807, 1619, 661, 1401, 4784, 9143, 4074, 3151, 1268, 1102, 7397, 1029, 1251, 1068, 1052, 1039, 2078, 1003, 1034, 1077, 1145, 1081, 1004, 1565];
const PLACES: [number, number][] = [
  [-1.8, 0.2], [1.8, 0.25], [-2.15, 1.5], [2.15, 1.5], [-1.45, 2.7], [1.5, 2.75], [-2.95, 0.3], [2.95, 0.3], [0.03, 3.0], [-3.35, 1.45], [-2.35, -1.1], [2.4, -1.1], [3.3, 1.5],
  [-4.55, 1.55], [-4.1, 0.2], [-2.85, 2.75], [2.95, 2.7], [-3.6, -1.1], [3.65, -1.1], [-5.3, 0.3], [-4.85, -1.15], [-4.2, 2.8], [-5.8, 1.6], [4.1, 0.3], [-6.5, 0.2], [-6.1, -1.2],
];

const a = new Vector3(), b = new Vector3(), turn = new Quaternion(), world = new Quaternion(), above = new Quaternion(), none = new Quaternion();
/** Turns a bone so that the next one lies in this direction. */
function aim(bone: Object3D, next: Object3D, x: number, y: number, z: number, much: number) {
  if (much <= 0.001) return;
  bone.updateWorldMatrix(true, false); next.updateWorldMatrix(false, false);
  a.setFromMatrixPosition(next.matrixWorld).sub(b.setFromMatrixPosition(bone.matrixWorld)).normalize();
  turn.setFromUnitVectors(a, b.set(x, y, z).normalize()).slerp(none, 1 - Math.min(1, much));
  bone.getWorldQuaternion(world).premultiply(turn);
  bone.quaternion.copy(bone.parent!.getWorldQuaternion(above).invert().multiply(world));
  bone.updateMatrixWorld(true);
}
const spin = new Quaternion(), axis = new Vector3();
/** Turns a bone about a direction in the world. */
function lean(bone: Object3D, x: number, y: number, z: number, by: number) {
  bone.updateWorldMatrix(true, false);
  bone.getWorldQuaternion(world).premultiply(spin.setFromAxisAngle(axis.set(x, y, z).normalize(), by));
  bone.quaternion.copy(bone.parent!.getWorldQuaternion(above).invert().multiply(world));
  bone.updateMatrixWorld(true);
}
/** An arm: `x` is sideways, away from the body, `f` is the way they face. */
function arm(rig: Object3D, side: "L" | "R", facing: number, x: number, y: number, f: number, much: number) {
  const get = (n: string) => rig.getObjectByName(`Fin_Bone_${n}_${side}`)!, s = side === "L" ? 1 : -1;
  const cos = Math.cos(facing), sin = Math.sin(facing), wx = s * x * cos + f * sin, wz = -s * x * sin + f * cos;
  aim(get("UpperArm"), get("ForeArm"), wx, y, wz, much);
  aim(get("ForeArm"), get("Hand"), wx, y, wz, much);
}
const face = (rig: Object3D, shape: FaceShape) => { if (rig.userData.shown !== shape) { applyMoodFace(rig, shape); rig.userData.shown = shape; } };

function Him() {
  const rig = useRef<Object3D | null>(null), move = useRef<AnimationMixer | null>(null), moves = useGLTF(FINI_ANIMATIONS_URL);
  const blow = useMemo(() => ({ value: 0 }), []);
  useEffect(() => rig.current!.traverse((o) => {
    o.castShadow = true;
    const m = (o as Mesh).material;
    if (!m) return;
    // A breeze in his beard, his hair and the tails of his coat.
    for (const mat of Array.isArray(m) ? m : [m]) {
      if (mat.name === "faceMesh") continue;
      const before = mat.onBeforeCompile;
      mat.customProgramCacheKey = () => "blown";
      mat.onBeforeCompile = (s, r) => {
        before.call(mat, s, r);
        s.uniforms.uBlow = blow;
        s.vertexShader = `uniform float uBlow;\n${s.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
          float out_ = length(position.xz), hair = smoothstep(.34, .56, out_) * smoothstep(.62, .8, position.y), tails = smoothstep(.5, .22, position.y) * smoothstep(.1, .3, out_) * step(.17, position.y);
          float w = sin(uBlow * 5. + position.x * 5. + position.y * 7.) + .5 * sin(uBlow * 8. - position.x * 9.);
          transformed.x += (.018 * w + .02) * hair + (.018 * w + .015) * tails; transformed.z += .012 * sin(uBlow * 6. + position.x * 8.) * (hair + tails);`);
      };
      mat.needsUpdate = true;
    }
  }), [blow]);
  useFrame(({ clock }) => {
    const r = rig.current, t = clock.elapsedTime % LOOP;
    if (!r?.parent) return;
    blow.value = t * ROUND;
    if (!move.current) { move.current = new AnimationMixer(r); move.current.clipAction(moves.animations.find((c) => c.name === "fin_custom_speech")!).play(); }
    move.current.setTime(t);
    // He stops for breath between sentences.
    const says = Math.sin(t * ROUND * 22) + Math.sin(t * ROUND * 15) + 0.35 > 0, quiet = t < 0.55 || (t > 4.65 && t < 4.95) || (t > 5.95 && t < PAW - 0.05) || t > 7.6;
    face(r, says && !quiet ? "open" : "happy");
  });
  return <group position={[0, CRATE, 0]} rotation-y={-0.1} scale={BIG}><FiniModel tokenId={11818} mood="happy" clip="fin_happy_idle" timeScale={0} compact rigRef={rig} /></group>;
}

function Someone({ id, at: [x, z], i }: { id: number; at: [number, number]; i: number }) {
  const rig = useRef<Object3D | null>(null), g = useRef<Group>(null);
  const r = useMemo(() => { const n = createRng(i * 77 + 5); return [n.next(), n.next(), n.next()]; }, [i]);
  const size = 0.84 * (0.95 + r[0] * 0.1), to = Math.atan2(-x, 0.35 - z), facing = to * (Math.abs(to) > 2.3 ? 1 : 0.72); // towards him, and a little towards us
  const high = Math.abs(x) < 1 ? 0.06 : 0.26; // the one at the front never reaches his feet
  const way = i % 4, first = r[1] > 0.5 ? "R" : "L", second = first === "R" ? "L" : "R";
  useEffect(() => g.current!.traverse((o) => { o.castShadow = true; }), []);
  useFrame(({ clock }) => {
    const m = rig.current, t = clock.elapsedTime % LOOP;
    if (!m?.parent || !g.current) return;
    // When his paw goes up theirs do too, the nearest first, and then they settle down to listen again.
    const up = since(PAW + 0.1 + Math.hypot(x, z) * 0.05 + r[1] * 0.2, t), joy = ease(0, 0.22, up) * (1 - ease(1.55 + r[2] * 0.3, 2.1 + r[2] * 0.3, up)), hop = Math.abs(Math.sin(up * (6.1 + r[2] * 0.6)));
    const agree = THUMPS.reduce((k, w) => { const d = since(w + 0.06 + r[0] * 0.08, t); return Math.max(k, d < 0.4 ? Math.sin((d / 0.4) * Math.PI) : 0); }, 0);
    const sway = Math.sin(t * ROUND * 3 + r[1] * 6);
    g.current.position.set(x, joy * (0.03 + hop * high) + (way === 0 ? agree * 0.09 : 0), z);
    g.current.rotation.set(0, facing + 0.05 * Math.sin(t * ROUND * 2 + r[2] * 6), (1 - joy) * 0.03 * sway + joy * 0.05 * Math.sin(up * 6));
    g.current.scale.set(size * (1 + joy * 0.03 * (1 - hop)), size * (1 - joy * 0.05 * (1 - hop)), size);
    g.current.updateMatrixWorld(true);
    const shake = Math.sin(up * 11 + r[0] * 6);
    // One paw up, both waving, clapping, or both up. On the thumps some of them pump a paw.
    const pump = way === 1 ? agree * 0.85 : 0;
    if (way === 2) for (const s of ["L", "R"] as const) arm(m, s, facing, 0.15 + 0.8 * Math.abs(Math.sin(up * 9)), 1.0, 0.75, joy);
    else {
      arm(m, first, facing, 1.1 + shake * 0.15, 1.5, 0.05, Math.max(joy, pump));
      arm(m, second, facing, 1.1 - shake * 0.15, way === 0 ? 0.2 : 1.35, 0.05, joy);
    }
    for (const s of ["L", "R"]) m.getObjectByName(`Fin_Bone_UpperArm_${s}`)!.scale.setScalar(1 + 0.75 * Math.max(joy, s === first ? pump : 0)); // short paws, big heads: a raised arm grows a little to be seen
    lean(m.getObjectByName("Fin_Bone_Head")!, Math.cos(facing), 0, -Math.sin(facing), -0.13 + (way === 3 ? agree * 0.16 : agree * 0.08) - joy * 0.05); // looking up at him
    face(m, joy > 0.4 || pump > 0.5 ? "open" : "happy");
  });
  return <group ref={g}><FiniModel tokenId={id} mood="happy" clip="fin_happy_idle" timeScale={IDLE / LOOP} compact rigRef={rig} /></group>;
}

const PLANK = ["#7d4630", "#b87443", "#d79a5c"];
function crate() {
  const p = new Painting(), rng = createRng(12), w = 1.5, h = CRATE;
  const wood = (seed: number) => (v: Vector3, c: Color) => ramp(c, 0.5 + 0.25 * Math.sin(v.x * 9 + seed) * Math.sin(v.y * 31 + seed * 3) + (seed % 1) * 0.35, ...PLANK);
  for (const z of [-1, 1]) for (let i = 0; i < 4; i++) p.add(new BoxGeometry(w, h / 4 - 0.035, 0.06, 12, 3, 1), wood(rng.next() * 9), {}, [0, -h / 2 + (i + 0.5) * (h / 4), z * (w / 2 - 0.05)]);
  for (const x of [-1, 1]) for (let i = 0; i < 4; i++) p.add(new BoxGeometry(0.06, h / 4 - 0.035, w - 0.1, 1, 3, 12), wood(rng.next() * 9), {}, [x * (w / 2 - 0.05), -h / 2 + (i + 0.5) * (h / 4), 0]);
  for (let i = 0; i < 5; i++) p.add(new BoxGeometry(w / 5 - 0.03, 0.07, w, 3, 1, 12), wood(rng.next() * 9), {}, [-w / 2 + (i + 0.5) * (w / 5), h / 2 - 0.035, 0]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.add(new BoxGeometry(0.16, h - 0.02, 0.1, 2, 10, 1), wood(rng.next() * 9), {}, [x * (w / 2 - 0.07), 0, z * (w / 2 + 0.02)]);
  p.add(new BoxGeometry(Math.hypot(w, h) - 0.34, 0.15, 0.06, 14, 2, 1), wood(4), {}, [0, 0, w / 2 + 0.03], [0, 0, Math.atan2(h, w)]);
  return p.done(1.58, 0.012);
}

/** The floor is the same flat red as the rest, with only shadows on it, so the film has no edge on the banner. */
const Floor = () => <mesh rotation-x={-Math.PI / 2} receiveShadow renderOrder={-9}><planeGeometry args={[60, 40]} /><shadowMaterial color="#5a0318" opacity={0.3} /></mesh>;

function Camera() {
  const { camera, size, advance, gl } = useThree();
  useEffect(() => { Object.assign(window, { loop: LOOP, step: (t: number) => advance(t), drawn: () => gl.info.render.triangles }); }, [advance, gl]);
  useFrame(() => {
    const c = camera as PerspectiveCamera, look: V3 = tall ? [0, 2.35, 0] : [0, 1.78, 0];
    c.position.set(0, tall ? 3.0 : 2.7, 13);
    c.lookAt(...look);
    c.fov = tall ? 32 : 21.5;
    // On a computer the words are on the left, so he stands right of the middle.
    if (tall) c.clearViewOffset(); else c.setViewOffset(size.width, size.height, -size.width * 0.17, 0, size.width, size.height);
    c.updateProjectionMatrix();
  });
  return null;
}

function Everyone() {
  const box = useMemo(crate, []);
  // Runs once every model has arrived.
  useEffect(() => { Object.assign(window, { everyone: true }); }, []);
  return (
    <>
      <hemisphereLight args={["#fff1ea", "#c65a68", 1.3]} />
      <directionalLight position={[-4, 7, 7]} intensity={1.45} color="#fff3e4" castShadow shadow-mapSize={[2048, 2048]} shadow-radius={5} shadow-camera-left={-10} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-6} shadow-bias={-0.0006} shadow-normalBias={0.03} />
      <directionalLight position={[2, 5, -8]} intensity={1.3} color="#ffd2b0" />
      {layer !== "him" && <><Floor /><primitive object={box} position={[0, CRATE / 2, 0]} />{PLACES.map((at, i) => <Someone key={i} id={FACES[i]} at={at} i={i} />)}</>}
      {layer !== "crowd" && <Him />}
    </>
  );
}

function Film() {
  return (
    <Canvas shadows="soft" frameloop="never" dpr={1} gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true }} camera={{ fov: 25, near: 0.5, far: 80 }} style={{ background: RED }} scene={{ background: layer === "him" ? null : new Color(RED) }}>
      <Camera />
      <Suspense fallback={null}><Everyone /></Suspense>
    </Canvas>
  );
}
createRoot(document.getElementById("root")!).render(<Film />);
