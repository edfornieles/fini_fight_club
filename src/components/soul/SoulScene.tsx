/** A small island above the clouds. Everything a Finiboo could care about circles it, each in a glass ball; one of them moves in.
 *  All of it runs on the scene's own clock, `beat` seconds since you let go. */
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { AdditiveBlending, Color, DoubleSide, type Group, type InstancedMesh, type Mesh, Object3D, type PointLight, ShaderMaterial, Vector3 } from "three";
import { Actor, type ActorApi } from "../../../widget/web/src/Actor";
import { Bursts, type BurstApi } from "../../../widget/web/src/Bursts";
import { Camera } from "../../../widget/web/src/camera";
import { KEPT } from "../../../widget/web/src/models";
import { sound } from "../../../widget/web/src/sound";
import { asset } from "../../lib/assetUrl";
import { finiModelUrl } from "../../lib/finiAssets";
import { FLAT, NOISE, rgb, useDrawn } from "../three/weather/kit";
import type { Sky, Soul } from "./souls";
import { Glass, Thing, type Told } from "./Things";

KEPT.body = finiModelUrl;
KEPT.move = (name) => asset(`/anim/${name}.glb`);
KEPT.draco = "https://www.gstatic.com/draco/versioned/decoders/1.5.5/";

export type Step = "choose" | "hold" | "moment";
/** When everything happens, in seconds after you let go. Without much motion, nothing flies or flashes, and it is over sooner. */
const FULL = { in: 1.5, gone: 1.9, beats: [2.5, 3.35], rise: 4.1, burst: 5.9, photo: 7.9, land: 8.7, done: 10.4 };
const CALM = { in: 1.2, gone: 1.5, beats: [2.1], rise: 99, burst: 3, photo: 4.2, land: 99, done: 6 };
export const timesFor = (still: boolean) => (still ? CALM : FULL);
const ease = (u: number) => { const x = Math.max(0, Math.min(1, u)); return x * x * (3 - 2 * x); };
const back = (u: number) => { const x = Math.max(0, Math.min(1, u)); return 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2; };
const CHEST = new Vector3(0, 0.78, 0.5), o = new Object3D(), v = new Vector3(), w = new Vector3();

/** Shared by everything below, changed every frame and never drawn from directly. */
type Now = { t: { value: number }; beat: number; turn: number; want: number; hold: number; dark: number; shine: number; flash: number; up: number };

export function SoulScene({ tokenId, souls, front, turn, step, hold, told, still, onStep, onPhoto, onDone }: {
  tokenId: number; souls: Soul[]; front: number;
  /** Which way the ring has been turned, in souls: 2.5 is between the third and the fourth. */
  turn: MutableRefObject<number>; step: Step; hold: MutableRefObject<number>; told: Told; still: boolean;
  onStep: (what: "gone" | "burst" | "land") => void; onPhoto: (canvas: HTMLCanvasElement) => void; onDone: () => void;
}) {
  const now = useRef<Now>({ t: { value: 0 }, beat: -1, turn: turn.current, want: 0, hold: 0, dark: 0, shine: 0, flash: 0, up: 0 });
  return (
    <Canvas flat dpr={[1, 1.75]} resize={{ offsetSize: true }} gl={{ antialias: true, powerPreference: "high-performance" }} camera={{ position: [0, 1.7, 7.4], fov: 40 }} style={{ position: "absolute", inset: 0, touchAction: "pan-y" }}>
      <World {...{ tokenId, souls, front, turn, step, hold, told, still, onStep, onPhoto, onDone, now }} />
    </Canvas>
  );
}

function World({ tokenId, souls, front, turn, step, hold, told, still, onStep, onPhoto, onDone, now }: Parameters<typeof SoulScene>[0] & { now: MutableRefObject<Now> }) {
  const { size, gl, scene, camera } = useThree(), shape = size.width / size.height, thin = shape < 0.8;
  const actor = useRef<ActorApi | null>(null), burst = useRef<BurstApi>(null), body = useRef<Group>(null), lamp = useRef<PointLight>(null), time = useRef(now.current.t);
  const soul = souls[front], T = timesFor(still), said = useRef(new Set<string>()), last = useRef({ onStep, onPhoto, onDone });
  last.current = { onStep, onPhoto, onDone };
  const chosen = step === "moment", [here, setHere] = useState(false), [seen, setSeen] = useState(false);
  useEffect(() => { if (step !== "moment") { now.current.beat = -1; said.current.clear(); setSeen(false); } else now.current.beat = 0; }, [step, now]);

  const spot = useRef(new Vector3());
  useFrame((_, dt) => {
    const n = now.current, d = Math.min(dt, 0.05), a = actor.current, once = (what: string, at: number, go: () => void) => { if (n.beat >= at && !said.current.has(what)) { said.current.add(what); go(); } };
    n.t.value += d;
    if (step === "moment" && here) n.beat += d;
    n.turn += (turn.current - n.turn) * (still ? 1 : 1 - Math.exp(-9 * d));
    n.hold += ((step === "hold" ? hold.current : chosen ? 1 : 0) - n.hold) * Math.min(1, d * 14);
    const b = n.beat, on = b >= 0;
    n.dark += ((on && b < T.burst ? 0.86 : step === "hold" ? 0.25 + n.hold * 0.4 : 0) - n.dark) * Math.min(1, d * (b > T.burst ? 6 : 2.2));
    n.shine = !on ? n.hold * 0.12 : b < T.gone ? 0.12 : b < T.burst ? 0.25 + ease((b - T.gone) / (T.burst - T.gone)) * 0.75 + (T.beats.some((x) => b > x && b < x + 0.3) ? 0.25 : 0) : 1 - 0.55 * ease((b - T.burst) / 2.5);
    n.flash = still || b < T.burst ? 0 : Math.max(0, 1 - (b - T.burst) / 1.1) ** 2 * 0.8;
    n.up = still ? 0 : ease((b - T.rise) / (T.burst - T.rise)) * 0.72 * (1 - ease((b - T.land + 0.75) / 0.75));
    if (body.current) { body.current.position.y = n.up + (n.up > 0.3 ? Math.sin(n.t.value * 2.1) * 0.03 : 0); body.current.rotation.y = still ? 0 : ease((b - T.rise) / 1.7) * Math.PI * 2 * (b < T.burst + 1 ? 1 : 0); }
    if (lamp.current) { lamp.current.intensity = n.shine * (b > T.burst ? 4 : 6.5); lamp.current.position.set(0, CHEST.y + n.up, 1.3); }
    if (!a) return;
    if (step !== "moment") { a.look(v.copy(spot.current)); a.reach(step === "hold" && n.hold > 0.02 ? spot.current : null); return; }
    if (b < T.gone) a.look(spot.current); else a.look(null);
    once("wow", 0, () => { a.face("wow"); sound.wish(); });
    once("gone", T.in, () => { a.reach(null); a.boing(-0.12); sound.plip(); last.current.onStep("gone"); });
    once("shut", T.gone, () => a.face("asleep"));
    T.beats.forEach((x, i) => once(`beat${i}`, x, () => { a.boing(0.16 + i * 0.12); sound.pulse(); navigator.vibrate?.([18, 170, 26]); }));
    once("rise", T.rise, () => { sound.grow(1); });
    once("burst", T.burst, () => {
      a.face("thrilled"); sound.reveal(5); sound.cheer(); navigator.vibrate?.(60); setSeen(true); last.current.onStep("burst");
      if (!still) { v.set(0, 1 + n.up, 0.6); burst.current?.("star", v, 22, 1.7); burst.current?.("confetti", v, 34, 1.7); }
    });
    once("photo", T.photo, () => { gl.render(scene, camera); last.current.onPhoto(gl.domElement); });
    once("land", T.land, () => { a.boing(-0.3); a.face("love"); sound.boing(4); burst.current?.("puff", v.set(0, 0.08, 0.5), 14, 1); last.current.onStep("land"); });
    if (still) once("love", T.burst + 1.2, () => a.face("love"));
    once("done", T.done, () => last.current.onDone());
  });

  const reach = thin ? 2.05 : 2.75;
  return (
    <>
      <Camera at={[0, chosen ? 1.55 : 1.75, 7.6]} look={[0, chosen ? 1.12 : 0.86, 0]} across={chosen ? (seen ? 3.5 : 2.7) : thin ? (step === "hold" ? 2.7 : 3.05) : Math.max(4.6, (step === "hold" ? 5.6 : 5.9) * shape)} lift={chosen ? (thin ? 0.05 : 0.09) : thin ? (size.height < 500 ? 0.22 : 0.15) : 0.2} sway={still ? 0 : 0.05} />
      <Heavens now={now} sky={soul.sky} />
      <hemisphereLight args={["#ffffff", soul.sky[1], 1.35]} />
      <directionalLight position={[-3, 6, 6]} intensity={1.8} color="#fff6e8" />
      <directionalLight position={[4, 3, -4]} intensity={1.6} color={soul.sky[3]} />
      <pointLight ref={lamp} color={soul.sky[3]} distance={5} decay={1.6} />
      <Island sky={soul.sky} />
      <group ref={body}>
        <Actor key={tokenId} ref={actor} fini={tokenId} mood="happy" lively={step !== "moment"} stance={seen ? "fin_dance" : step === "moment" ? "fin_custom_stargaze" : undefined} onReady={() => setHere(true)} />
        <Heart now={now} colour={soul.sky[3]} T={T} still={still} />
      </group>
      {souls.map((s, i) => <Orb key={s.id} soul={s} i={i} of={souls.length} now={now} front={i === front} step={step} reach={reach} told={i === front ? told : NOTHING} spot={spot} turn={turn} T={T} />)}
      {chosen && !still && <Threads now={now} sky={soul.sky} T={T} />}
      {chosen && <Giant soul={soul} now={now} told={told} time={time} T={T} thin={thin} />}
      <Bursts ref={burst} />
    </>
  );
}
const NOTHING: Told = {};

/** The whole sky in one go: its colours, clouds you could walk on, stars when it is dark, and rays from behind. */
function Heavens({ now, sky }: { now: MutableRefObject<Now>; sky: Sky }) {
  const want = useMemo(() => sky.map(rgb), [sky]), { size } = useThree();
  const m = useDrawn(() => new ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { uTime: now.current.t, uTop: { value: want[0].clone() }, uMid: { value: want[1].clone() }, uLow: { value: want[2].clone() }, uGlow: { value: want[3].clone() }, uDark: { value: 0 }, uShine: { value: 0 }, uFlash: { value: 0 }, uShape: { value: 1 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy * 2., 1., 1.); }",
    fragmentShader: `varying vec2 vUv; uniform float uTime, uDark, uShine, uFlash, uShape; uniform vec3 uTop, uMid, uLow, uGlow; ${NOISE}
      void main(){
        vec2 p = vec2((vUv.x - .5) * uShape, vUv.y); float y = vUv.y;
        vec3 c = mix(uLow, uMid, smoothstep(.26, .58, y)); c = mix(c, uTop, smoothstep(.5, 1.02, y));
        // Long brushed cloud, high up.
        float high = fbm(vec2(p.x * 2.2 + uTime * .012, y * 7.)); c = mix(c, mix(uLow, vec3(1.), .3), smoothstep(.52, .86, high) * .34 * smoothstep(.4, .7, y));
        // Stars come out where it is dark enough for them.
        float night = clamp(1. - dot(uTop, vec3(.4)) * 1.6 + uDark, 0., 1.) * smoothstep(.36, .8, y);
        vec2 g = p * 34.; vec2 id = floor(g); float h = hash(id); vec2 at = vec2(hash(id + 3.1), hash(id + 7.7)) * .7 + .15;
        c += step(.82, h) * smoothstep(.09, .0, length(fract(g) - at)) * (.55 + .45 * sin(uTime * (1. + h * 2.) + h * 40.)) * night;
        c = mix(c, uTop * .34, uDark * (.55 + .35 * smoothstep(.2, .9, y)));
        // Light behind it, with slow fans turning against each other.
        vec2 q = p - vec2(0., .6); float r = length(q), a = atan(q.y, q.x);
        float fan = noise(vec2(a * 5. + uTime * .1, 1.)) * noise(vec2(a * 9. - uTime * .07, 6.));
        c = mix(c, uGlow, clamp((.34 * exp(-r * 4.2) + uShine * (.75 * exp(-r * 3.) + fan * 1.3 * exp(-r * 1.5))) * 1., 0., .92));
        // Heaps of cloud below, the near ones bigger. Lit along the crown.
        for (int i = 0; i < 4; i++) { float k = float(i), s = 7.5 - k * 1.45, x = p.x * s + uTime * (.012 + k * .012) + k * 13.7;
          float top = .335 - k * .072 + fbm(vec2(x * .62, k * 5.)) * .13 + abs(sin(x * 1.25 + noise(vec2(x, k)) * 2.6)) * .02;
          float under = top - y; vec3 crown = mix(mix(uLow, vec3(1.), .62 - k * .05), uGlow, .16 + uShine * .5), belly = mix(uMid, uLow, .5 - k * .1);
          vec3 cl = mix(crown, belly, smoothstep(0., .13, under + (noise(vec2(x * 2.4, y * 22.)) - .5) * .035)); cl = mix(cl, uTop * .55, uDark * .72);
          c = mix(c, cl, smoothstep(0., .012, under) * .96); }
        c = mix(c, mix(uGlow, vec3(1.), .55), uFlash);
        gl_FragColor = vec4(c, 1.);
      }`,
  }), []);
  useFrame((_, dt) => {
    const u = m.uniforms, k = 1 - Math.exp(-3.2 * Math.min(dt, 0.05)), n = now.current;
    [u.uTop, u.uMid, u.uLow, u.uGlow].forEach((x, i) => (x.value as Vector3).lerp(want[i], k));
    u.uDark.value = n.dark; u.uShine.value = n.shine; u.uFlash.value = n.flash; u.uShape.value = size.width / size.height;
  });
  return <mesh material={m} frustumCulled={false} renderOrder={-10} raycast={() => null}><planeGeometry args={[1, 1]} /></mesh>;
}

const Soft = ({ c, glow = 0.1 }: { c: string; glow?: number }) => <meshStandardMaterial color={c} roughness={0.95} emissive={c} emissiveIntensity={glow} />;
/** Just big enough to stand on. */
function Island({ sky }: { sky: Sky }) {
  const grass = useMemo(() => "#" + new Color("#7ccf7a").lerp(new Color(sky[1]), 0.22).getHexString(), [sky]), rock = useMemo(() => "#" + new Color("#a88fb5").lerp(new Color(sky[0]), 0.3).getHexString(), [sky]);
  const blades = useRef<InstancedMesh>(null);
  useEffect(() => {
    for (let i = 0; i < 70; i++) { const a = i * 2.39996, r = 0.62 + ((i * 37) % 100) / 100 * 0.7; o.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r * 0.8); o.rotation.set((((i * 13) % 10) - 5) * 0.05, a, (((i * 7) % 10) - 5) * 0.06); o.scale.setScalar(0.7 + ((i * 29) % 10) * 0.07); o.updateMatrix(); blades.current!.setMatrixAt(i, o.matrix); }
    blades.current!.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <group position-y={-0.02}>
      <mesh position-y={-0.1} scale={[1.45, 0.13, 1.18]}><sphereGeometry args={[1, 48, 20]} /><Soft c={grass} glow={0.16} /></mesh>
      {([[0, -0.52, 0, 0.98, 0.45], [-0.42, -0.6, 0.1, 0.5, 0.9], [0.4, -0.66, 0.05, 0.52, 0.95], [0.02, -0.92, 0, 0.42, 1], [0.1, -1.27, 0, 0.17, 1.2]] as const).map(([x, y, z, r, tall], i) => <mesh key={i} position={[x, y, z]} rotation-y={i * 1.3} scale={[r * 1.15, r * tall, r]}><dodecahedronGeometry args={[1]} /><meshStandardMaterial color={rock} flatShading roughness={1} emissive={rock} emissiveIntensity={0.14} /></mesh>)}
      {([[-1.15, -0.55, 0.13], [1.2, -0.7, 0.1], [0.72, -1.25, 0.09]] as const).map(([x, y, r], i) => <mesh key={i} position={[x, y, 0.3]} rotation={[i, i * 2, 0]}><dodecahedronGeometry args={[r]} /><meshStandardMaterial color={rock} flatShading roughness={1} /></mesh>)}
      <instancedMesh ref={blades} args={[undefined, undefined, 70]}><coneGeometry args={[0.018, 0.13, 4]} /><Soft c={grass} glow={0.3} /></instancedMesh>
      {([[-1.02, 0.34, "#ffffff"], [-0.86, 0.6, "#ffd95f"], [1.03, 0.3, "#ff9ec4"], [0.84, 0.62, "#ffffff"], [1.16, 0.02, "#ffd95f"], [-1.18, 0.02, "#ff9ec4"]] as const).map(([x, z, c], i) => (
        <group key={i} position={[x, 0, z]}><mesh position-y={0.06}><cylinderGeometry args={[0.008, 0.01, 0.12, 6]} /><Soft c="#4fa35c" /></mesh>{[0, 1, 2, 3, 4].map((k) => <mesh key={k} position={[Math.cos(k * 1.257) * 0.03, 0.13, Math.sin(k * 1.257) * 0.03]}><sphereGeometry args={[0.024, 10, 8]} /><Soft c={c} glow={0.4} /></mesh>)}<mesh position-y={0.137}><sphereGeometry args={[0.02, 10, 8]} /><Soft c="#ffb347" glow={0.5} /></mesh></group>
      ))}
    </group>
  );
}

function Orb({ soul, i, of, now, front, step, reach, told, spot, turn, T }: { soul: Soul; i: number; of: number; now: MutableRefObject<Now>; front: boolean; step: Step; reach: number; told: Told; spot: MutableRefObject<Vector3>; turn: MutableRefObject<number>; T: typeof FULL }) {
  const g = useRef<Group>(null), time = useRef(now.current.t), big = useRef(0), out = useRef(0);
  useFrame((_, dt) => {
    const n = now.current, d = Math.min(dt, 0.05), x = g.current!, b = n.beat;
    // Which way round it is from the front: 0 is right in front of you.
    let off = (i - n.turn) % of; if (off > of / 2) off -= of; if (off < -of / 2) off += of;
    const a = (off / of) * Math.PI * 2, near = Math.max(0, 1 - Math.abs(off));
    v.set(Math.sin(a) * reach, 0.66 - Math.cos(a) * 0.58 + Math.sin(n.t.value * 1.1 + i * 1.7) * 0.05, Math.cos(a) * reach * 0.92);
    out.current += ((step === "choose" ? 0 : 1) - out.current) * Math.min(1, d * 4);
    big.current += ((0.26 + near * 0.13) - big.current) * Math.min(1, d * 12);
    let s = big.current;
    if (front) {
      w.set(0, 0.1, 2.15); // held out to it
      v.lerp(w, out.current); s += out.current * 0.03;
      v.lerp(w.set(CHEST.x, CHEST.y, 1.35), n.hold * 0.55 * out.current);
      if (step === "hold") { const j = n.hold * 0.022; v.x += Math.sin(n.t.value * 47) * j; v.y += Math.cos(n.t.value * 53) * j; s *= 1 + Math.sin(n.t.value * 9) * 0.03 * n.hold; }
      if (b >= 0) { const u = ease(b / T.in); v.lerp(w.set(CHEST.x, CHEST.y, CHEST.z + 0.35 * (1 - u)), u); s *= 1 - 0.62 * u; s *= 1 - ease((b - T.in) / (T.gone - T.in)); }
      spot.current.copy(v);
    } else { v.multiplyScalar(1 + out.current * 0.5); s *= Math.max(0, 1 - out.current * 1.15); }
    x.position.copy(v);
    x.scale.setScalar(Math.max(0.0001, s));
    x.visible = s > 0.004;
  });
  return (
    <group ref={g} onClick={(e) => { e.stopPropagation(); if (step !== "choose" || e.delta > 6) return; let off = (i - turn.current) % of; if (off > of / 2) off -= of; if (off < -of / 2) off += of; turn.current += off; }}>
      <Thing id={soul.id} time={time} told={told} />
      <Glass colour={soul.sky[3]} />
    </group>
  );
}

/** The light inside, and a ring for every beat of it. */
function Heart({ now, colour, T, still }: { now: MutableRefObject<Now>; colour: string; T: typeof FULL; still: boolean }) {
  const glow = useRef<Mesh>(null), rings = useRef<Group>(null);
  const m = useDrawn(() => new ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, uniforms: { uC: { value: rgb(colour) }, uK: { value: 0 } }, vertexShader: FLAT, fragmentShader: "varying vec2 vUv; uniform vec3 uC; uniform float uK; void main(){ float d = length(vUv - .5) * 2.; gl_FragColor = vec4(uC + pow(max(0., 1. - d), 6.) * .5, (pow(max(0., 1. - d), 2.6)) * uK); }" }), [colour]);
  const line = useMemo(() => [...T.beats, T.burst, T.burst + 0.14], [T]);
  useFrame(() => {
    const n = now.current, b = n.beat;
    m.uniforms.uK.value = b < T.in ? 0 : Math.min(0.7, n.shine * (b > T.burst ? 0.8 * (1 - ease((b - T.burst) / 1.6)) + 0.12 : 0.68));
    glow.current!.scale.setScalar(1.1 + n.shine * 1.5);
    rings.current!.children.forEach((r, i) => { const u = (b - line[i]) / (i < T.beats.length ? 1.1 : 1.5), on = u > 0 && u < 1 && !(still && i >= T.beats.length); r.visible = on; if (!on) return; r.scale.setScalar(0.25 + (1 - (1 - u) ** 3) * (i < T.beats.length ? 1.7 : 5.5)); ((r as Mesh).material as { opacity: number }).opacity = (1 - u) ** 1.5 * 0.9; });
  });
  return (
    <group position={[CHEST.x, CHEST.y, CHEST.z + 0.35]}>
      <mesh ref={glow} material={m} renderOrder={6} raycast={() => null}><planeGeometry args={[1, 1]} /></mesh>
      <group ref={rings}>{line.map((_, i) => <mesh key={i} visible={false} renderOrder={7} raycast={() => null} rotation-x={i === line.length - 1 ? -1.25 : 0}><ringGeometry args={[0.93, 1, 72]} /><meshBasicMaterial color={colour} transparent depthTest={false} depthWrite={false} side={DoubleSide} blending={AdditiveBlending} toneMapped={false} /></mesh>)}</group>
    </group>
  );
}

const N = 260;
/** Threads of light that come up out of the ground, wind round it and go in; then everything they were flies out again. */
function Threads({ now, sky, T }: { now: MutableRefObject<Now>; sky: Sky; T: typeof FULL }) {
  const mesh = useRef<InstancedMesh>(null), c = useMemo(() => [sky[3], sky[4], sky[2]].map((x) => new Color(x)), [sky]);
  useEffect(() => { for (let i = 0; i < N; i++) mesh.current!.setColorAt(i, c[i % 3]); mesh.current!.instanceColor!.needsUpdate = true; }, [c]);
  useFrame(() => {
    const b = now.current.beat, start = T.gone + 0.5, m = mesh.current!;
    m.visible = b > start;
    if (!m.visible) return;
    for (let i = 0; i < N; i++) {
      const s = ((i * 61) % N) / N, q = ((i * 97) % N) / N;
      let size: number;
      if (b < T.burst) {
        // Three arms, winding up and closing in.
        const born = start + s * (T.burst - start - 1.1), u = (b - born) / 1.5;
        const at = (u: number, to: Vector3) => { const k = ease(u), a = (i % 3) * 2.094 + u * 7 + q * 0.5, r = (1.75 + q * 0.3) * (1 - k) ** 0.8 + 0.08; return to.set(Math.cos(a) * r, -0.25 + k * (1.05 + now.current.up) + Math.sin(u * 3.1) * 0.5 * (1 - k), Math.sin(a) * r * 0.9 + 0.35 * k); };
        at(u, o.position); at(u + 0.03, w);
        size = u <= 0 || u >= 1 ? 0 : Math.sin(u * Math.PI) ** 0.6;
      } else {
        const u = (b - T.burst) / (2.4 + q * 2), a = i * 2.39996, up = 1 - (2 * ((i * 31) % N)) / N, r = Math.sqrt(1 - up * up), far = 1.6 + q * 3.2;
        const at = (u: number, to: Vector3) => { const k = 1 - (1 - Math.min(1, u)) ** 3; return to.set(Math.cos(a) * r * k * far, 1.45 + up * k * far * 0.9 - u * u * 0.9, Math.sin(a) * r * k * far * 0.7); };
        at(u, o.position); at(u + 0.03, w);
        size = u >= 1 ? 0 : (1 - u) * (0.75 + 0.5 * Math.sin(b * 9 + i));
      }
      // Drawn out along the way it is going, like a spark on a slow photograph.
      const long = Math.min(5, 1 + o.position.distanceTo(w) * 22), k = Math.max(0, size) * (0.014 + q * 0.016);
      o.lookAt(w);
      o.scale.set(k, k, k * long);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[undefined, undefined, N]} frustumCulled={false} raycast={() => null} renderOrder={5}><sphereGeometry args={[1, 6, 5]} /><meshBasicMaterial toneMapped={false} /></instancedMesh>;
}

/** What moved in, as big as the sky. */
function Giant({ soul, now, told, time, T, thin }: { soul: Soul; now: MutableRefObject<Now>; told: Told; time: MutableRefObject<{ value: number }>; T: typeof FULL; thin: boolean }) {
  const g = useRef<Group>(null), size = thin ? 1.95 : 2, wide = soul.id === "lights" ? 1.7 : 1;
  useFrame(() => { const u = (now.current.beat - T.burst) / 1.5, k = back(u); g.current!.visible = u > 0; g.current!.scale.set(size * k * wide, size * k, size * k); g.current!.position.y = 0.4 + (thin ? 2.15 : 2) * Math.min(1, k); });
  return <group ref={g} position={[0, 2, -3.4]} visible={false}><Thing id={soul.id} time={time} told={told} /></group>;
}
