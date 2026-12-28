/** The little world inside each soul, about one unit from its middle to its edge. The same one hangs huge in the sky once it has moved in. */
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { AdditiveBlending, BackSide, DoubleSide, type Group, type Mesh, RepeatWrapping, ShaderMaterial, Shape, TextureLoader, Vector2, Vector3 } from "three";
import { GEAR } from "../../../widget/web/src/gear";
import { moonAt, type Quake } from "../../lib/moreSources";
import type { WeatherKind } from "../../lib/weather";
import type { Sport } from "../three/football/sports";
import { FLAT, NOISE, rgb, useDrawn } from "../three/weather/kit";

export type Told = { moon?: { lit: number; growing: boolean }; quakes?: Quake[]; weather?: WeatherKind; /** What the team plays. */ sport?: Sport };
type Clock = MutableRefObject<{ value: number }>;
const M = ({ c, glow = 0.22, rough = 0.6, metal = 0 }: { c: string; glow?: number; rough?: number; metal?: number }) => <meshStandardMaterial color={c} roughness={rough} metalness={metal} emissive={c} emissiveIntensity={glow} />;
const star = (r = 1, k = 0.45) => { const s = new Shape(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, d = i % 2 ? r * k : r; s[i ? "lineTo" : "moveTo"](Math.sin(a) * d, Math.cos(a) * d); } return s.closePath(); };
const BALL = "varying vec3 vN, vP, vE; void main(){ vP = normalize(position); vN = normalize(normalMatrix * normal); vec4 e = modelViewMatrix * vec4(position, 1.); vE = normalize(-e.xyz); gl_Position = projectionMatrix * e; }";

function Moon({ time, told }: { time: Clock; told: Told }) {
  const m = useDrawn(() => new ShaderMaterial({ uniforms: { uLit: { value: 0.85 }, uSide: { value: 1 }, uTime: time.current }, vertexShader: BALL,
    fragmentShader: `varying vec3 vN, vP, vE; uniform float uLit, uSide; ${NOISE}
      float crater(vec3 p, vec3 c, float r){ float d = distance(p, normalize(c)) / r; return smoothstep(1., .8, d) * -.2 + smoothstep(.25, 0., abs(d - 1.)) * .13; }
      void main(){
        vec3 p = vP; float g = fbm(p.xy * 3.2 + p.z * 2.) * .5 + fbm(p.yz * 7.) * .18;
        float c = crater(p, vec3(.3,.4,.8), .3) + crater(p, vec3(-.5,.1,.8), .22) + crater(p, vec3(.1,-.5,.8), .26) + crater(p, vec3(.65,-.1,.7), .17) + crater(p, vec3(-.25,.65,.7), .15) + crater(p, vec3(-.45,-.45,.75), .13) + crater(p, vec3(-.05,.08,1.), .11) + crater(p, vec3(-.8,-.1,.3), .2);
        // Lit from the side the Sun is really on tonight.
        float a = acos(clamp(uLit * 2. - 1., -1., 1.)); vec3 sun = normalize(vec3(sin(a) * uSide, .06, cos(a)));
        float day = smoothstep(-.06, .22, dot(vN, sun));
        vec3 skin = mix(vec3(.80,.78,.86), vec3(1.,.985,.93), g + .28) + c;
        vec3 dark = vec3(.16,.19,.40) + c * .25 + g * .05;
        gl_FragColor = vec4(mix(dark, skin, day) + pow(1. - max(dot(vN, vE), 0.), 3.) * vec3(.35,.36,.5) * (.25 + day), 1.);
      }` }), []);
  useFrame(() => { m.uniforms.uLit.value = told.moon?.lit ?? 0.85; m.uniforms.uSide.value = told.moon?.growing === false ? -1 : 1; });
  return <mesh material={m}><sphereGeometry args={[0.92, 64, 48]} /></mesh>;
}

const WET = new Set(["drizzle", "rain", "downpour", "storm", "hail", "ice"]), WHITE = new Set(["snow", "heavy-snow", "hail"]), DRY = new Set(["clear", "hot", "clear-night"]), DARK = new Set(["storm", "downpour", "hail"]), OUT = new Set(["clear", "hot", "partly"]);
/** The sky over the town that was picked. Before that, a bit of everything. */
function Weather({ time, told }: { time: Clock; told: Told }) {
  const cloud = useRef<Group>(null), rays = useRef<Group>(null), drops = useRef<Group>(null), bolt = useRef<Mesh>(null), k = told.weather;
  const sun = !k || OUT.has(k), night = k === "clear-night", clouds = !k || !DRY.has(k), falling = !k || WET.has(k) || WHITE.has(k), snow = !!k && WHITE.has(k), grey = k && DARK.has(k) ? "#a9b3d6" : k && !OUT.has(k) ? "#e6ebfa" : "#ffffff";
  const zag = useMemo(() => { const p = new Shape(); ([[0.02, 0], [0.16, 0], [0.06, -0.2], [0.17, -0.2], [-0.1, -0.56], [-0.02, -0.27], [-0.12, -0.27]] as const).forEach(([x, y], i) => p[i ? "lineTo" : "moveTo"](x, y)); return p; }, []), spark = useMemo(() => star(0.1, 0.42), []);
  useFrame(() => {
    const t = time.current.value;
    if (cloud.current) cloud.current.position.x = (sun ? 0.2 : 0) + Math.sin(t * 0.7) * 0.1;
    if (rays.current) rays.current.rotation.z = t * 0.25;
    if (bolt.current) bolt.current.scale.setScalar(Math.sin(t * 2.3) > 0.55 || Math.sin(t * 5.1) > 0.93 ? 1 : 0.001); // slow, never a strobe
    drops.current?.children.forEach((d, i) => { const u = (t * (snow ? 0.28 : 0.7) + i * 0.29) % 1; d.position.y = -0.28 - u * 0.5; if (snow) d.position.z = Math.sin(t + i * 2) * 0.1; d.scale.setScalar(u < 0.1 ? u * 10 : u > 0.8 ? (1 - u) * 5 : 1); });
  });
  return (
    <group>
      {sun && <group position={clouds ? [-0.25, 0.25, -0.15] : [0, 0, 0]} scale={clouds ? 1 : 1.35}>
        <mesh><sphereGeometry args={[0.42, 32, 24]} /><M c="#ffc92e" glow={0.75} /></mesh>
        <group ref={rays}>{Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0]} rotation-z={a - Math.PI / 2}><capsuleGeometry args={[0.045, 0.1, 4, 10]} /><M c="#ffdd6b" glow={0.8} /></mesh>; })}</group>
      </group>}
      {night && <><group scale={0.56}><Moon time={time} told={{ moon: moonAt(Date.now()) }} /></group>{[[-0.68, 0.36, 1.2], [0.62, 0.5, 0.9], [0.72, -0.28, 1.3], [-0.55, -0.5, 0.8], [-0.02, 0.8, 0.7]].map(([x, y, z], i) => <mesh key={i} position={[x, y, 0.1]} scale={z}><extrudeGeometry args={[spark, { depth: 0.04, bevelEnabled: false }]} /><M c="#ffe58a" glow={0.8} /></mesh>)}</>}
      {clouds && <group ref={cloud} position={[0.2, -0.12, 0.25]} scale={sun ? 1 : 1.3}>
        {([[-0.36, 0, 0.23], [-0.1, 0.14, 0.31], [0.22, 0.08, 0.27], [0.45, -0.03, 0.19], [0.05, -0.08, 0.26]] as const).map(([x, y, r], i) => <mesh key={i} position={[x, y, i % 2 ? 0.06 : 0]}><sphereGeometry args={[r, 24, 18]} /><M c={grey} glow={0.35} rough={1} /></mesh>)}
        {k === "storm" && <mesh ref={bolt} position={[0.05, -0.2, 0.3]}><extrudeGeometry args={[zag, { depth: 0.06, bevelEnabled: false }]} /><M c="#ffd23f" glow={0.9} /></mesh>}
      </group>}
      {falling && <group ref={drops} position={[sun ? 0.2 : 0.02, -0.12, 0.25]}>{(k ? [-0.42, -0.26, -0.1, 0.06, 0.22, 0.38, 0.5] : [-0.3, -0.1, 0.12, 0.33]).map((x, i) => <mesh key={i} position-x={x}><sphereGeometry args={[snow ? 0.055 : 0.05, 12, 10]} /><M c={snow ? "#ffffff" : "#5cc4ff"} glow={0.5} rough={snow ? 1 : 0.2} /></mesh>)}</group>}
    </group>
  );
}

function Anything({ time }: { time: Clock }) {
  const up = useRef<Group>(null), s = useMemo(() => star(0.17, 0.48), []), page = useMemo(() => { const p = new Shape(); p.moveTo(0, 0); p.bezierCurveTo(0.2, 0.16, 0.45, 0.14, 0.72, 0.04); p.lineTo(0.72, -0.02); p.bezierCurveTo(0.45, 0.07, 0.2, 0.08, 0, -0.08); return p; }, []);
  useFrame(() => { const t = time.current.value; up.current!.children.forEach((c, i) => { const a = t * 0.8 + (i * Math.PI * 2) / 5; c.position.set(Math.cos(a) * 0.46, 0.22 + Math.sin(t * 1.3 + i * 1.7) * 0.2, Math.sin(a) * 0.3); c.rotation.y = t + i; }); });
  return (
    <group position-y={0.02}>
      <group position={[0, -0.5, 0.05]} rotation-x={0.5}>
        {[1, -1].map((k) => <group key={k} scale-x={k}>
          <mesh position={[0, 0, -0.45]}><extrudeGeometry args={[page, { depth: 0.9, bevelEnabled: false, curveSegments: 12 }]} /><meshStandardMaterial color="#fffaf0" emissive="#fff1dc" emissiveIntensity={0.4} side={DoubleSide} roughness={0.9} /></mesh>
          <mesh position={[0.38, -0.09, 0]} rotation-z={0.03}><boxGeometry args={[0.8, 0.045, 0.98]} /><M c="#7b3fd0" /></mesh>
          {[-0.28, -0.12, 0.04, 0.2].map((z) => <mesh key={z} position={[0.4, 0.135, z]} rotation-x={-Math.PI / 2} rotation-y={-0.03}><planeGeometry args={[0.42, 0.035]} /><meshBasicMaterial color="#c9aee8" side={DoubleSide} /></mesh>)}
        </group>)}
      </group>
      <group ref={up}>
        <mesh><extrudeGeometry args={[s, { depth: 0.05, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }]} /><M c="#ffd84d" glow={0.6} /></mesh>
        <group><mesh><sphereGeometry args={[0.13, 20, 16]} /><M c="#ff8fc7" glow={0.4} /></mesh><mesh rotation-x={1.2}><torusGeometry args={[0.21, 0.018, 8, 36]} /><M c="#ffe3f4" glow={0.6} /></mesh></group>
        <group><mesh position={[-0.05, -0.08, 0]} scale={[1.2, 0.9, 0.9]}><sphereGeometry args={[0.065, 14, 12]} /><M c="#66d9ff" glow={0.5} /></mesh><mesh position={[0.015, 0.05, 0]}><cylinderGeometry args={[0.014, 0.014, 0.27, 8]} /><M c="#66d9ff" glow={0.5} /></mesh><mesh position={[0.06, 0.16, 0]} rotation-z={-0.7}><capsuleGeometry args={[0.02, 0.09, 4, 8]} /><M c="#66d9ff" glow={0.5} /></mesh></group>
        <mesh rotation={[0.5, 0.4, 0]}><boxGeometry args={[0.17, 0.17, 0.17]} /><M c="#7be08b" glow={0.35} /></mesh>
        <mesh><octahedronGeometry args={[0.13]} /><M c="#b79bff" glow={0.5} rough={0.2} /></mesh>
      </group>
    </group>
  );
}

/** How much bigger each sport's ball is here than on its own ground, and how it is turned to be seen best. */
const SHOWN: Record<Exclude<Sport, "soccer">, { size: number; tilt: [number, number, number] }> = {
  basketball: { size: 2.9, tilt: [0.3, 0, 0.25] }, gridiron: { size: 3.3, tilt: [0.25, 0, 0.55] }, baseball: { size: 5, tilt: [0.2, 0, 0.3] }, hockey: { size: 5.4, tilt: [0.5, 0, 0.28] },
};
function Ball({ time, told }: { time: Clock; told: Told }) {
  return told.sport && told.sport !== "soccer" ? <OtherBall key={told.sport} time={time} sport={told.sport} /> : <Football time={time} />;
}
function OtherBall({ time, sport }: { time: Clock; sport: Exclude<Sport, "soccer"> }) {
  const at = useRef<Group>(null), turns = useRef<Group>(null), ball = useMemo(() => { const o = GEAR[sport].ball(); o.traverse((m) => { m.castShadow = false; }); return o; }, [sport]), { size, tilt } = SHOWN[sport];
  useEffect(() => () => ball.traverse((m) => (m as Mesh).geometry?.dispose()), [ball]);
  useFrame(() => {
    const t = time.current.value;
    if (sport === "gridiron") turns.current!.rotation.x = t * 1.6; // a spiral
    else turns.current!.rotation.y = t * 0.9;
    at.current!.position.y = sport === "hockey" ? Math.sin(t * 1.6) * 0.06 : Math.abs(Math.sin(t * 2.1)) * 0.22 - 0.12; // a puck floats, the rest bounce
  });
  return <group ref={at}><group rotation={tilt}><group ref={turns} scale={size}><primitive object={ball} dispose={null} /></group></group></group>;
}
function Football({ time }: { time: Clock }) {
  const b = useRef<Group>(null);
  const m = useDrawn(() => new ShaderMaterial({ vertexShader: BALL, fragmentShader: `varying vec3 vN, vP, vE;
    void main(){
      float g = 1.618034, best = 0., next = 0.; vec3 p = normalize(vP);
      for (int i = 0; i < 12; i++) { float f = float(i), a = mod(f, 2.) * 2. - 1., b = (mod(floor(f / 2.), 2.) * 2. - 1.) * g; vec3 v = f < 4. ? vec3(0., a, b) : f < 8. ? vec3(a, b, 0.) : vec3(b, 0., a); float d = dot(p, normalize(v)); if (d > best) { next = best; best = d; } else if (d > next) next = d; }
      float patch_ = smoothstep(.925, .935, best), seam = 1. - smoothstep(.0, .012, abs(best - next)); seam *= 1. - patch_;
      float l = .62 + .48 * max(dot(vN, normalize(vec3(-.4,.8,.6))), 0.);
      vec3 c = mix(mix(vec3(1.), vec3(.62,.66,.75), seam * .8), vec3(.12,.13,.22), patch_) * l;
      gl_FragColor = vec4(c + pow(1. - max(dot(vN, vE), 0.), 3.) * .35, 1.);
    }` }), []);
  useFrame(() => { const t = time.current.value; b.current!.rotation.set(t * 0.5, t * 0.8, 0); b.current!.position.y = Math.abs(Math.sin(t * 2.1)) * 0.22 - 0.12; });
  return <group ref={b}><mesh material={m}><sphereGeometry args={[0.68, 48, 36]} /></mesh></group>;
}

const curtain = (time: Clock, a: string, b: string, seed: number, much = 1) => new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { uTime: time.current, uA: { value: rgb(a) }, uB: { value: rgb(b) } },
  vertexShader: `varying vec2 vUv; uniform float uTime; void main(){ vUv = uv; vec3 p = position; float s = ${seed.toFixed(1)};
    p.z += sin(p.x * 3.1 + uTime * .7 + s) * .22 + sin(p.x * 7.3 - uTime * .5 + s * 2.) * .07; p.x += sin(uv.y * 2. + uTime * .4 + s) * .05; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
  fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec3 uA, uB; ${NOISE}
    void main(){ float s = ${seed.toFixed(1)}; float rays = .35 + .65 * noise(vec2(vUv.x * 34. + s * 9. + uTime * .5, uTime * .25)); float foot = .1 + noise(vec2(vUv.x * 5. + uTime * .2, s)) * .2;
      float a = smoothstep(foot - .06, foot + .04, vUv.y) * pow(1. - smoothstep(foot, 1., vUv.y), 1.5) * rays * smoothstep(0., .16, vUv.x) * smoothstep(1., .84, vUv.x);
      gl_FragColor = vec4(mix(uA, uB, smoothstep(.15, .85, vUv.y)), a * ${much.toFixed(2)}); }` });
function Lights({ time }: { time: Clock }) {
  const one = useDrawn(() => curtain(time, "#5dffb4", "#9a6bff", 1, 1.25), []), two = useDrawn(() => curtain(time, "#8dffd2", "#ff7bd0", 4, 0.9), []), three = useDrawn(() => curtain(time, "#3fe0ff", "#7d6bff", 7, 0.7), []);
  return (
    <group>
      {[[one, 0, 0.1, 1.5], [two, -0.25, 0.22, 1.3], [three, -0.45, 0.32, 1.6]].map(([m, z, y, w], i) => <mesh key={i} position={[0, y as number, z as number]} material={m as ShaderMaterial} raycast={() => null}><planeGeometry args={[w as number, 1.15, 48, 6]} /></mesh>)}
      <mesh position={[0, -0.92, 0]} scale={[1, 0.5, 1]}><sphereGeometry args={[0.78, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2]} /><M c="#dff2ff" glow={0.12} rough={1} /></mesh>
      {([[-0.36, 0.12, 0.8], [0.3, 0.2, 1], [0.48, -0.1, 0.6], [-0.12, -0.3, 0.7]] as const).map(([x, z, s], i) => <group key={i} position={[x, -0.6 - x * x * 0.4, z]} scale={s}>{[0, 1, 2].map((k) => <mesh key={k} position-y={0.08 + k * 0.1}><coneGeometry args={[0.13 - k * 0.03, 0.16, 8]} /><M c="#1f5b58" glow={0.1} /></mesh>)}</group>)}
    </group>
  );
}

const Flower = ({ c, h }: { c: string; h: number }) => (
  <group>
    <mesh position-y={h / 2}><cylinderGeometry args={[0.022, 0.03, h, 8]} /><M c="#4fa35c" /></mesh>
    <mesh position={[0.09, h * 0.45, 0]} rotation-z={-0.9} scale={[0.05, 0.14, 0.025]}><sphereGeometry args={[1, 12, 10]} /><M c="#79c86c" /></mesh>
    {Array.from({ length: 6 }, (_, k) => <mesh key={k} position={[Math.cos((k * Math.PI) / 3) * 0.11, h + Math.sin((k * Math.PI) / 3) * 0.11, 0]} scale={[1, 1, 0.55]}><sphereGeometry args={[0.085, 16, 12]} /><M c={c} glow={0.35} /></mesh>)}
    <mesh position={[0, h, 0.045]}><sphereGeometry args={[0.075, 16, 12]} /><M c="#fff3c4" glow={0.5} /></mesh>
  </group>
);
/** The garden it will live in: a flower for each day. */
function Company({ time }: { time: Clock }) {
  const bed = useRef<Group>(null);
  useFrame(() => { const t = time.current.value; bed.current!.children.forEach((f, i) => { f.rotation.z = Math.sin(t * 1.6 + i) * 0.07 + (i - 1.5) * -0.08; f.scale.y = 1 + Math.sin(t * 0.9 + i * 1.9) * 0.08; }); });
  return (
    <group position-y={-0.05}>
      <mesh position-y={-0.62}><cylinderGeometry args={[0.52, 0.36, 0.42, 32]} /><M c="#e98a5b" /></mesh>
      <mesh position-y={-0.42} rotation-x={Math.PI / 2}><torusGeometry args={[0.52, 0.055, 12, 40]} /><M c="#f5a273" /></mesh>
      <mesh position-y={-0.42} scale={[1, 0.25, 1]}><sphereGeometry args={[0.5, 24, 12]} /><M c="#6b4632" glow={0.05} rough={1} /></mesh>
      <group ref={bed} position-y={-0.36}>{([[-0.33, 0.4, "#ff8fc0"], [-0.11, 0.6, "#ffc94d"], [0.12, 0.78, "#a98bff"], [0.34, 1.0, "#ff7eb6"]] as const).map(([x, h, c], i) => <group key={i} position={[x, 0, (i % 2) * -0.1]}><Flower c={c} h={h} /></group>)}</group>
    </group>
  );
}

function Sea({ time }: { time: Clock }) {
  const boat = useRef<Group>(null), swell = (x: number, z: number, t: number) => Math.sin(x * 4 + t * 1.7) * 0.07 + Math.sin(z * 5 - t * 1.2 + x * 2) * 0.045;
  const top = useDrawn(() => new ShaderMaterial({ side: DoubleSide, uniforms: { uTime: time.current }, vertexShader: `varying float vH; varying vec2 vP; uniform float uTime; void main(){ vec3 p = position; float k = smoothstep(.86, .6, length(p.xy)); vH = (sin(p.x * 4. + uTime * 1.7) * .07 + sin(-p.y * 5. - uTime * 1.2 + p.x * 2.) * .045); p.z += vH; vP = p.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `varying float vH; varying vec2 vP; uniform float uTime; ${NOISE} void main(){ float f = smoothstep(.055, .1, vH + (noise(vP * 16. + uTime * .6) - .5) * .06); vec3 c = mix(vec3(.05,.48,.72), vec3(.28,.86,.86), smoothstep(-.1, .1, vH)); gl_FragColor = vec4(mix(c, vec3(1.), f), .96); }` }), []);
  const deep = useDrawn(() => new ShaderMaterial({ vertexShader: BALL, fragmentShader: "varying vec3 vN, vP, vE; void main(){ float r = 1. - max(dot(vN, vE), 0.); gl_FragColor = vec4(mix(vec3(.02,.27,.55), vec3(.14,.68,.82), smoothstep(-.9, 0., vP.y)) + r * r * vec3(.3,.45,.45), 1.); }" }), []);
  useFrame(() => { const t = time.current.value; boat.current!.position.y = swell(0.1, 0.1, t) + 0.05; boat.current!.rotation.set(Math.sin(t * 1.2) * 0.12, 0.5, Math.cos(t * 1.7) * 0.2); });
  return (
    <group position-y={-0.05}>
      <mesh material={deep}><sphereGeometry args={[0.86, 40, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /></mesh>
      <mesh material={top} rotation-x={-Math.PI / 2}><circleGeometry args={[0.86, 48]} /></mesh>
      <mesh material={top} rotation-x={-Math.PI / 2}><ringGeometry args={[0.02, 0.86, 48, 18]} /></mesh>
      <group ref={boat} position={[0.1, 0, 0.1]}>
        <mesh scale={[1, 0.5, 0.5]} rotation-x={Math.PI}><sphereGeometry args={[0.26, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><M c="#ff7a5c" glow={0.35} /></mesh>
        <mesh position-y={0.26}><cylinderGeometry args={[0.014, 0.014, 0.52, 8]} /><M c="#9a6a45" /></mesh>
        <mesh position={[0.1, 0.29, 0]} scale={[1, 1, 0.14]}><coneGeometry args={[0.17, 0.42, 4]} /><M c="#fffdf5" glow={0.5} /></mesh>
      </group>
    </group>
  );
}

function Station({ time }: { time: Clock }) {
  const ship = useRef<Group>(null);
  const world = useDrawn(() => new ShaderMaterial({ uniforms: { uTime: time.current }, vertexShader: BALL, fragmentShader: `varying vec3 vN, vP, vE; uniform float uTime; ${NOISE} void main(){ float n = fbm(vP.xz * 5. + vec2(uTime * .05, 0.)); vec3 c = mix(vec3(.08,.32,.75), vec3(.95,.98,1.), smoothstep(.5, .72, n)); float r = 1. - max(dot(vN, vE), 0.); gl_FragColor = vec4(c * (.55 + .5 * max(dot(vN, vec3(-.4,.75,.5)), 0.)) + pow(r, 2.2) * vec3(.45,.75,1.), 1.); }` }), []);
  useFrame(() => { const t = time.current.value; ship.current!.rotation.set(0.35 + Math.sin(t * 0.4) * 0.12, 0.45 + Math.sin(t * 0.3) * 0.25, 0.14); ship.current!.position.y = 0.2 + Math.sin(t * 0.8) * 0.05; });
  return (
    <group>
      <mesh position={[0, -1.18, -0.1]} material={world}><sphereGeometry args={[0.85, 48, 32]} /></mesh>
      <group ref={ship} scale={0.92}>
        <mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.03, 0.03, 1.5, 8]} /><M c="#dfe5f2" metal={0.2} /></mesh>
        <mesh rotation-x={Math.PI / 2}><capsuleGeometry args={[0.1, 0.5, 8, 20]} /><M c="#ffffff" glow={0.3} /></mesh>
        <mesh position={[0, -0.02, 0.1]} rotation-z={Math.PI / 2}><capsuleGeometry args={[0.075, 0.26, 8, 16]} /><M c="#eef2fb" glow={0.3} /></mesh>
        {[0.06, -0.08].map((z) => <mesh key={z} position={[0.1, 0.03, z + 0.12]} rotation-y={Math.PI / 2}><circleGeometry args={[0.03, 14]} /><meshBasicMaterial color="#ffd95f" /></mesh>)}
        {[-0.68, -0.44, 0.44, 0.68].map((x) => [0.3, -0.3].map((y) => <group key={`${x}${y}`} position={[x, y, 0]}><mesh><boxGeometry args={[0.17, 0.48, 0.015]} /><M c="#3b56d8" glow={0.45} rough={0.25} /></mesh>{[-0.16, -0.05, 0.06, 0.17].map((h) => <mesh key={h} position={[0, h, 0.009]}><planeGeometry args={[0.17, 0.008]} /><meshBasicMaterial color="#ffd48a" side={DoubleSide} /></mesh>)}</group>))}
      </group>
    </group>
  );
}

const Gold = () => <meshStandardMaterial color="#ffc72e" emissive="#ff9d1c" emissiveIntensity={0.42} roughness={0.28} metalness={0.25} />;
function Coin({ time }: { time: Clock }) {
  const c = useRef<Group>(null), s = useMemo(() => star(0.34, 0.5), []);
  useFrame(() => { const t = time.current.value; c.current!.rotation.y = Math.sin(t * 1.3) * 0.75; c.current!.position.y = Math.sin(t * 2.2) * 0.07; });
  return (
    <group ref={c}>
      <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.7, 0.7, 0.14, 56]} /><Gold /></mesh>
      {[1, -1].map((k) => <group key={k} rotation-y={k > 0 ? 0 : Math.PI} position-z={k * 0.07}><mesh><torusGeometry args={[0.62, 0.05, 12, 56]} /><Gold /></mesh><mesh><extrudeGeometry args={[s, { depth: 0.04, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }]} /><meshStandardMaterial color="#fff0a8" emissive="#ffd23f" emissiveIntensity={0.5} roughness={0.3} /></mesh></group>)}
    </group>
  );
}

/** The real map, with a ring wherever the ground really shook this week. */
function Ground({ time, told }: { time: Clock; told: Told }) {
  const globe = useRef<Group>(null), rings = useRef<Group>(null), land = useLoader(TextureLoader, "/soul/land.png");
  const m = useDrawn(() => { land.wrapS = RepeatWrapping; return new ShaderMaterial({ uniforms: { uMap: { value: land }, uTime: time.current }, vertexShader: BALL.replace("varying vec3", "varying vec2 vUv; varying vec3").replace("vP =", "vUv = uv; vP ="),
    fragmentShader: `varying vec2 vUv; varying vec3 vN, vP, vE; uniform sampler2D uMap; uniform float uTime; ${NOISE}
      void main(){ float l = smoothstep(.4, .6, texture2D(uMap, vUv).r), n = fbm(vP.xy * 6. + vP.z * 5.);
        float vein = smoothstep(.06, 0., abs(fbm(vP.yz * 3.4 + vP.x * 2.) - .5)) * (.55 + .45 * sin(uTime * 1.6 + n * 9.));
        vec3 c = mix(vec3(.22,.09,.16) + vein * vec3(1.,.36,.1) * .75, mix(vec3(.93,.55,.35), vec3(1.,.80,.55), n), l);
        float r = 1. - max(dot(vN, vE), 0.); gl_FragColor = vec4(c * (.72 + .4 * max(dot(vN, normalize(vec3(-.4,.7,.6))), 0.)) + pow(r, 2.6) * vec3(1.,.55,.25), 1.); }` }); }, [land]);
  const spots = useMemo(() => (told.quakes ?? []).slice().sort((a, b) => b.size - a.size).slice(0, 26).map((q) => { const a = (q.lat * Math.PI) / 180, o = (q.lng * Math.PI) / 180; return { size: q.size, at: new Vector3(Math.cos(a) * Math.cos(o), Math.sin(a), -Math.cos(a) * Math.sin(o)) }; }), [told.quakes]);
  useFrame(() => { const t = time.current.value; globe.current!.rotation.set(0.25, t * 0.28, 0); rings.current!.children.forEach((r, i) => { const u = (t * 0.55 + i * 0.37) % 1; r.scale.setScalar(0.03 + u * (spots[i].size - 3.5) * 0.09); ((r as Mesh).material as { opacity: number }).opacity = 1 - u; }); });
  return (
    <group ref={globe} scale={0.9}>
      <mesh material={m}><sphereGeometry args={[1, 64, 48]} /></mesh>
      <group ref={rings}>{spots.map((s, i) => <mesh key={i} position={s.at.clone().multiplyScalar(1.012)} onUpdate={(o) => o.lookAt(o.parent!.localToWorld(s.at.clone().multiplyScalar(3)))}><ringGeometry args={[0.72, 1, 28]} /><meshBasicMaterial color="#fff2b0" transparent depthWrite={false} side={DoubleSide} /></mesh>)}</group>
    </group>
  );
}

function BigDay({ time }: { time: Clock }) {
  const cake = useRef<Group>(null), fire = useRef<Group>(null);
  useFrame(() => { const t = time.current.value; cake.current!.rotation.y = t * 0.35; fire.current!.children.forEach((f, i) => f.scale.set(1 + Math.sin(t * 11 + i) * 0.12, 1.25 + Math.sin(t * 13 + i * 2) * 0.25, 1)); });
  const wicks = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2; return [Math.cos(a) * 0.22, Math.sin(a) * 0.22] as const; });
  return (
    <group ref={cake} position-y={-0.12}>
      <mesh position-y={-0.58}><cylinderGeometry args={[0.76, 0.66, 0.06, 40]} /><M c="#ffffff" /></mesh>
      <mesh position-y={-0.36}><cylinderGeometry args={[0.6, 0.6, 0.4, 40]} /><M c="#ffb8cf" /></mesh>
      <mesh position-y={0.02}><cylinderGeometry args={[0.4, 0.4, 0.36, 36]} /><M c="#fff1d6" /></mesh>
      {[[0.6, -0.17, 14], [0.4, 0.19, 10]].map(([r, y, n]) => <group key={r} position-y={y}><mesh><cylinderGeometry args={[r + 0.02, r + 0.02, 0.06, 40]} /><M c={r > 0.5 ? "#fff6ea" : "#ff8fb1"} /></mesh>{Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * r, -0.05 - (i % 3) * 0.03, Math.sin(a) * r]} scale={[1, 1.6, 1]}><sphereGeometry args={[0.055, 12, 10]} /><M c={r > 0.5 ? "#fff6ea" : "#ff8fb1"} /></mesh>; })}</group>)}
      {wicks.map(([x, z], i) => <mesh key={i} position={[x, 0.36, z]}><cylinderGeometry args={[0.025, 0.025, 0.28, 10]} /><M c={["#7fd6ff", "#ffd95f", "#b79bff", "#8be08b", "#ff8f6b"][i]} /></mesh>)}
      <group ref={fire}>{wicks.map(([x, z], i) => <mesh key={i} position={[x, 0.57, z]}><sphereGeometry args={[0.045, 12, 12]} /><meshBasicMaterial color="#fff0a0" /></mesh>)}</group>
    </group>
  );
}

function Cup({ time }: { time: Clock }) {
  const cup = useRef<Group>(null), s = useMemo(() => star(0.19, 0.5), []), side = useMemo(() => [[0, -0.62], [0.4, -0.62], [0.4, -0.52], [0.13, -0.44], [0.08, -0.18], [0.24, -0.06], [0.46, 0.18], [0.52, 0.52], [0.56, 0.56], [0.48, 0.56], [0.4, 0.2], [0, 0.05]].map(([x, y]) => new Vector2(x, y)), []);
  useFrame(() => { const t = time.current.value; cup.current!.rotation.y = Math.sin(t * 0.8) * 0.6; cup.current!.position.y = Math.sin(t * 1.8) * 0.05; });
  return (
    <group ref={cup}>
      <mesh><latheGeometry args={[side, 44]} /><meshStandardMaterial color="#ffc72e" emissive="#ff9d1c" emissiveIntensity={0.42} roughness={0.28} metalness={0.25} side={DoubleSide} /></mesh>
      {[1, -1].map((k) => <mesh key={k} position={[k * 0.55, 0.27, 0]} scale={[0.8, 1, 1]}><torusGeometry args={[0.2, 0.045, 12, 28]} /><Gold /></mesh>)}
      <mesh position={[0, 0.2, 0.44]} rotation-x={0.28}><extrudeGeometry args={[s, { depth: 0.04, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }]} /><M c="#fff6cf" glow={0.55} /></mesh>
    </group>
  );
}

const THINGS: Record<string, (p: { time: Clock; told: Told }) => JSX.Element> = { moon: Moon, weather: Weather, wonder: Anything, sports: Ball, lights: Lights, company: Company, sea: Sea, station: Station, coin: Coin, ground: Ground, bigday: BigDay, game: Cup };
export function Thing({ id, time, told }: { id: string; time: Clock; told: Told }) {
  const It = THINGS[id];
  return It ? <It time={time} told={told} /> : null;
}

/** A glass ball to keep one in: a bright rim, a highlight, and a soft light round the outside. */
export function Glass({ colour, r = 1.12 }: { colour: string; r?: number }) {
  const rim = useDrawn(() => new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uC: { value: rgb(colour) } }, vertexShader: BALL,
    fragmentShader: "varying vec3 vN, vP, vE; uniform vec3 uC; void main(){ float f = 1. - max(dot(vN, vE), 0.); float shine = smoothstep(.965, .99, dot(vN, normalize(vec3(-.5,.62,.6)))) * .85 + smoothstep(.985, .995, dot(vN, normalize(vec3(.55,-.5,.66)))) * .4; gl_FragColor = vec4(mix(uC, vec3(1.), .35), pow(f, 2.4) * .95 + .05 + shine); }" }), [colour]);
  const halo = useDrawn(() => new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC: { value: rgb(colour) } }, vertexShader: FLAT, fragmentShader: "varying vec2 vUv; uniform vec3 uC; void main(){ float d = length(vUv - .5) * 2.; gl_FragColor = vec4(uC, pow(max(0., 1. - d), 2.2) * .75); }", side: BackSide }), [colour]);
  halo.side = DoubleSide;
  return (<><mesh material={halo} position-z={-0.4} raycast={() => null} renderOrder={-1}><planeGeometry args={[r * 4.4, r * 4.4]} /></mesh><mesh material={rim} raycast={() => null} renderOrder={4}><sphereGeometry args={[r, 48, 36]} /></mesh></>);
}
