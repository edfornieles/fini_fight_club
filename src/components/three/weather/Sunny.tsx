/** A clear day: a big soft sun, light falling in slants through the trees, dust and seeds adrift in it, and butterflies. */
import { type MutableRefObject, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, CanvasTexture, DoubleSide, type Group, type Mesh, MeshBasicMaterial, ShaderMaterial, SRGBColorSpace, Vector3 } from "three";
import type { DayPhase } from "../../../lib/daylight";
import { blend, type DayPart } from "../../../lib/dayparts";
import { cards, FLAT, Mist, NOISE, rgb, type Time, useDrawn } from "./kit";

const TINT: Record<DayPhase, { sun: string; halo: string; beam: string; mote: string; at: [number, number]; strength: number }> = {
  day: { sun: "#fffdf0", halo: "#ffe58a", beam: "#fff4c2", mote: "#fffbe0", at: [-3.4, 11.4], strength: 1 },
  dusk: { sun: "#fff1cf", halo: "#ffb16b", beam: "#ffc58a", mote: "#ffe6b8", at: [-3.6, 9.2], strength: 1.15 },
  night: { sun: "#ffd9c9", halo: "#ff9f9a", beam: "#ffb9a8", mote: "#ffe3dc", at: [-3.9, 4.2], strength: 0.9 },
};
const tint = (part: DayPart) => ({ ...blend(TINT, part), ...LOW[part] });
/** Near the horizon it does as it likes: just up through the mist, blazing low, or gone, with only its glow left. */
const LOW: Partial<Record<DayPart, Partial<(typeof TINT)["day"]>>> = {
  first: { sun: "#fff3e4", halo: "#ffc4b0", at: [-3.4, 5.6], strength: 0.85 },
  golden: { sun: "#fff6d2", halo: "#ffbd5e", beam: "#ffcf86", at: [-3.7, 7.6], strength: 1.5 },
  dusk: { halo: "#ff9c86", beam: "#ffb0a4", at: [-1.3, 4.5], strength: 1.1 },
};
/** The light on everything, once the sun is down or only just up. */
export const sunShade = (part: DayPart) => ({ first: "#dde4f8", dusk: "#bdbcf2" } as Partial<Record<DayPart, string>>)[part];

function Sun({ time, phase }: { time: Time; phase: DayPart }) {
  const t = tint(phase);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time, uSun: { value: rgb(t.sun) }, uHalo: { value: rgb(t.halo) }, uK: { value: t.strength } }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uTime, uK; uniform vec3 uSun, uHalo; ${NOISE}
      void main(){
        vec2 p = (vUv - .5) * 2.; float r = length(p), a = atan(p.y, p.x);
        float disc = smoothstep(.105, .092, r);
        float glow = .8 * exp(-r * 8.) + .34 * exp(-r * 3.);
        // Two slow fans of rays turning against each other, so the light seems alive.
        float rays = noise(vec2(a * 5.1 + uTime * .06, 1.)) * noise(vec2(a * 8.3 - uTime * .045, 7.));
        glow += rays * .6 * smoothstep(.09, .2, r) * exp(-r * 2.8);
        glow *= smoothstep(1., .55, r);
        gl_FragColor = vec4(mix(uHalo, uSun, clamp(disc + glow * .6, 0., 1.)), clamp(disc + glow * uK, 0., 1.));
      }`,
  }), [phase, time]);
  return <mesh position={[t.at[0], t.at[1], -30.6]} material={m} raycast={() => null}><planeGeometry args={[30, 30]} /></mesh>;
}

/** Sunbeams: broad soft slants that brighten and fade as leaves move somewhere out of sight. */
function Beams({ time, phase, soft }: { time: Time; phase: DayPart; soft: number }) {
  const t = tint(phase);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: time, uC: { value: rgb(t.beam) }, uK: { value: t.strength * soft } }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uTime, uK; uniform vec3 uC; ${NOISE}
      void main(){
        // They fan out from the sun, up and to the left of the picture.
        vec2 p = vUv - vec2(-.12, 1.35); float a = atan(p.x, -p.y);
        float b = noise(vec2(a * 13. + uTime * .05, uTime * .07)) * .65 + noise(vec2(a * 31. - uTime * .06, 4.)) * .35;
        b = smoothstep(.42, .86, b);
        float edge = smoothstep(0., .3, vUv.y) * smoothstep(1., .72, vUv.y) * smoothstep(0., .12, vUv.x) * smoothstep(1., .6, vUv.x);
        gl_FragColor = vec4(uC, b * edge * .17 * uK);
      }`,
  }), [phase, time, soft]);
  return (
    <>
      <mesh position={[0, 3.2, -3.4]} material={m} raycast={() => null} renderOrder={3}><planeGeometry args={[9, 7.2]} /></mesh>
      <mesh position={[0.3, 2.3, 1.5]} scale={[0.72, 0.72, 1]} material={m} raycast={() => null} renderOrder={5}><planeGeometry args={[7, 6.4]} /></mesh>
    </>
  );
}

/** Dust and seeds, drifting. They light up as they cross a beam. */
function Motes({ time, phase, count }: { time: Time; phase: DayPart; count: number }) {
  const g = useDrawn(() => cards(count, 61), [count]);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time, uC: { value: rgb(tint(phase).mote) } },
    vertexShader: `attribute vec4 seed; uniform float uTime; varying vec2 vUv; varying float vA;
      void main(){
        float t = uTime * (.05 + seed.w * .05), close = step(.93, seed.z);
        vec3 p = vec3(fract(seed.x + t * .5) * 7. - 3.5, .12 + fract(seed.y + t * .23) * 3.6, 2.4 - seed.z * 5.);
        p.x += sin(uTime * .7 + seed.w * 40.) * .18; p.y += sin(uTime * .9 + seed.x * 30.) * .12;
        p = mix(p, vec3(p.x * .5, p.y, 3.6), close);
        float edge = smoothstep(0., .08, fract(seed.x + t * .5)) * smoothstep(1., .92, fract(seed.x + t * .5));
        vA = edge * (.25 + .75 * pow(.5 + .5 * sin(uTime * (.8 + seed.w) + p.x * 2.4 + seed.y * 20.), 2.)) * mix(1., .4, close);
        vUv = uv; vec4 v = viewMatrix * vec4(p, 1.);
        v.xy += (uv - .5) * mix(.02 + .035 * seed.w * seed.w, .1, close);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: "varying vec2 vUv; varying float vA; uniform vec3 uC; void main(){ gl_FragColor = vec4(uC, smoothstep(1., .1, length(vUv - .5) * 2.) * vA); }",
  }), [phase, time]);
  return <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} renderOrder={5} />;
}

/* ------------------------------------------------------------ butterflies */
function paintWing([deep, bright, edge]: [string, string, string]) {
  const c = document.createElement("canvas"), g = (c.width = c.height = 128, c.getContext("2d")!);
  const wing = (k: number, fill: string) => {
    g.fillStyle = fill;
    g.beginPath(); // the body is along the left edge
    g.moveTo(2, 66);
    g.bezierCurveTo(20, 66 - 66 * k, 96 * k + 6, 6 + 40 * (1 - k), 118 * k, 24 + 30 * (1 - k));
    g.bezierCurveTo(124 * k, 48, 84 * k, 66, 40, 68);
    g.bezierCurveTo(92 * k, 70, 98 * k, 104 * k + 12, 70 * k, 118 * k + 5);
    g.bezierCurveTo(44 * k, 126 * k, 14, 96, 2, 66);
    g.fill();
  };
  wing(1, edge);
  wing(0.88, deep);
  wing(0.64, bright);
  g.fillStyle = "#ffffff";
  for (const [x, y, r] of [[96, 32, 5], [82, 24, 3.4], [68, 100, 4.4], [56, 107, 3]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
/** Where a butterfly wants to be. `sits` folds its wings and holds it still. */
export type Flight = { to: Vector3; sits: boolean };
const _v = new Vector3(), _w = new Vector3();

/** It never flies straight: it bobs with every beat, and turns to face where it is going. */
export function Butterfly({ flight, colours, size, time, seed, onPress }: { flight: MutableRefObject<Flight>; colours: [string, string, string]; size: number; time: Time; seed: number; onPress?: () => void }) {
  const all = useRef<Group>(null), left = useRef<Mesh>(null), right = useRef<Mesh>(null);
  const paint = useDrawn(() => paintWing(colours), []);
  const skin = useDrawn(() => new MeshBasicMaterial({ map: paint, alphaTest: 0.4, side: DoubleSide, toneMapped: false, fog: false }), [paint]);
  const st = useRef({ v: new Vector3(), ready: false, turn: 0, beat: seed * 9, fold: 0 }).current;
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), f = flight.current, a = all.current!, t = time.value + seed * 31;
    if (!st.ready) { a.position.copy(f.to); st.ready = true; }
    st.fold += ((f.sits ? 1 : 0) - st.fold) * Math.min(1, d * 6);
    _v.copy(f.to).sub(a.position);
    const far = _v.length();
    if (f.sits && far < 0.16) { a.position.lerp(f.to, 1 - Math.exp(-14 * d)); st.v.multiplyScalar(0.8); }
    else {
      _w.set(Math.sin(t * 3.7) + Math.sin(t * 6.1) * 0.6, Math.sin(t * 5.3) * 1.1 + Math.sin(t * 2.9), Math.sin(t * 4.3) * 0.7).multiplyScalar(Math.min(1.5, far * 2.4));
      st.v.addScaledVector(_v.multiplyScalar(9).add(_w), d).multiplyScalar(1 - 3.6 * d);
      a.position.addScaledVector(st.v, d);
    }
    st.beat += d * (24 - st.fold * 21);
    const flap = (0.18 + 1.05 * (0.5 + 0.5 * Math.sin(st.beat))) * (1 - st.fold) + (1.02 + 0.32 * Math.sin(st.beat)) * st.fold;
    left.current!.rotation.y = Math.PI + flap;
    right.current!.rotation.y = -flap;
    a.position.y += Math.cos(st.beat) * 0.0045 * (1 - st.fold);
    st.turn += (Math.max(-0.9, Math.min(0.9, -st.v.x * 0.8)) - st.turn) * Math.min(1, d * 5);
    a.rotation.set(-0.35 - st.fold * 0.1, 0.35 * st.fold, st.turn);
  });
  return (
    <group ref={all} scale={size}>
      {[left, right].map((r, i) => <mesh key={i} ref={r} material={skin} raycast={() => null}><planeGeometry args={[1, 1.1]} onUpdate={(g) => { if (!g.userData.moved) { g.translate(0.5, 0, 0); g.userData.moved = true; } }} /></mesh>)}
      <mesh scale={[0.055, 0.34, 0.06]} raycast={() => null}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#4a3148" toneMapped={false} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.07, 0.42, 0]} rotation-z={-s * 0.4} raycast={() => null}><cylinderGeometry args={[0.011, 0.011, 0.26, 5]} /><meshBasicMaterial color="#4a3148" toneMapped={false} /></mesh>)}
      {onPress && <mesh visible={false} onPointerDown={(e) => { e.stopPropagation(); onPress(); }}><sphereGeometry args={[2.4, 8, 6]} /></mesh>}
    </group>
  );
}
/** Two that mind their own business, over by the long grass. */
function Others({ time }: { time: Time }) {
  const a = useRef<Flight>({ to: new Vector3(-1.3, 0.7, -1.6), sits: false }), b = useRef<Flight>({ to: new Vector3(1.5, 0.9, -2.2), sits: false });
  useFrame(() => {
    const t = time.value;
    a.current.to.set(-1.45 + Math.sin(t * 0.33) * 0.6, 0.62 + Math.sin(t * 0.51) * 0.3, -1.5 + Math.sin(t * 0.27) * 0.7);
    b.current.to.set(1.5 + Math.sin(t * 0.29 + 2) * 0.6, 0.85 + Math.sin(t * 0.43 + 1) * 0.4, -2.1 + Math.cos(t * 0.31) * 0.6);
  });
  return (
    <>
      <Butterfly flight={a} colours={["#ffd45c", "#fff0a6", "#e58a2e"]} size={0.085} time={time} seed={1.3} />
      <Butterfly flight={b} colours={["#f7f3ff", "#ffffff", "#b9a6e8"]} size={0.08} time={time} seed={2.7} />
    </>
  );
}

/** The sun comes up on one side and goes down on the other. */
const RISING: Partial<Record<DayPart, true>> = { first: true, morning: true };

export function Sunny({ phase, time, calm = false, beams = 1 }: { phase: DayPart; time: Time; calm?: boolean; /** How strongly its light shows in the air. */ beams?: number }) {
  useFrame(({ clock }) => { time.value = clock.elapsedTime; }, -1);
  const count = useMemo(() => (calm ? 30 : 110), [calm]);
  return (
    <>
      <group scale-x={RISING[phase] ? -1 : 1}>
        <Sun time={time} phase={phase} />
        <Beams time={time} phase={phase} soft={beams} />
      </group>
      <Motes time={time} phase={phase} count={count} />
      {phase === "first" && <Mist time={time} colour="#ffe9ec" thick={0.85} />}
      {!calm && <Others time={time} />}
    </>
  );
}
