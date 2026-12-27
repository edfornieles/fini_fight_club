/** The Electric Cup's world: a neon city in a storm, a floor that carries current, and one great ball of caught lightning. */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import {
  AdditiveBlending, BufferAttribute, CatmullRomCurve3, Color, ConeGeometry, DoubleSide, type Group, type InstancedMesh, type Mesh, type MeshBasicMaterial, Object3D, ShaderMaterial, TubeGeometry, Vector3,
} from "three";
import { createRng } from "../../game/rng";
import type { DayPart } from "../../lib/dayparts";
import { calm, FloorShadow, glow, Halo, Sky, turned, useDrawn } from "./diorama";
import { hang, paintSky } from "./PaintedMeadow";

type Mood = { sky: string[]; cloud: [string, string, string]; far: string; mid: string; near: string; floor: string };
const MOOD: Partial<Record<DayPart, Mood>> = {
  dusk: { sky: ["#33307c", "#8a4fae", "#ff9db4"], cloud: ["#51408f", "#8f58ab", "#e88ab8"], far: "#7a4c9c", mid: "#4c3a86", near: "#2c2a66", floor: "#262a68" },
  evening: { sky: ["#1d1f5e", "#4b3a96", "#c264b4"], cloud: ["#322d74", "#5a4299", "#a35cb0"], far: "#54408e", mid: "#36337c", near: "#22245e", floor: "#1f2458" },
  night: { sky: ["#12143f", "#2a2f78", "#5b57b8"], cloud: ["#1f2258", "#3b3b84", "#6d5fb4"], far: "#3a3d86", mid: "#282c6c", near: "#181b4c", floor: "#191d4c" },
};
const NEON = ["#5ff0ff", "#ff7ae0", "#ffe45c", "#a98bff"];

function paintCity(phase: DayPart, m: Mood) {
  const { c, g, W, H, horizon, rng } = paintSky(phase, m);
  // Ribbons of light across the storm.
  g.globalCompositeOperation = "screen";
  for (const [y, tall, colour] of [[250, 150, "#39e6d0"], [330, 120, "#7a6bff"], [215, 90, "#ff6fd2"]] as const) {
    for (let x = 0; x < W; x += 6) {
      const top = y + Math.sin(x / 310 + y) * 62 + Math.sin(x / 97) * 14, long = tall * (0.7 + 0.3 * Math.sin(x / 43 + y));
      const s = g.createLinearGradient(0, top, 0, top + long);
      s.addColorStop(0, colour + "00");
      s.addColorStop(0.65, colour + "3a");
      s.addColorStop(1, colour + "00");
      g.fillStyle = s;
      g.fillRect(x, top, 6, long);
    }
  }
  g.globalCompositeOperation = "source-over";
  const street = horizon + 62;
  const row = (colour: string, low: number, high: number, wide: number, lamps: number) => {
    for (let x = -60; x < W; ) {
      const w = rng.range(0.6, 1.3) * wide, h = rng.range(low, high), top = street - h, kind = Math.floor(rng.next() * 4), neon = rng.pick(NEON);
      const wall = g.createLinearGradient(x, 0, x + w, 0);
      wall.addColorStop(0, "#" + new Color(colour).lerp(new Color("#ffffff"), 0.16).getHexString());
      wall.addColorStop(0.5, colour);
      g.fillStyle = wall;
      g.beginPath();
      g.roundRect(x, top, w, h + 40, kind === 0 ? [w / 2, w / 2, 0, 0] : [w * 0.16, w * 0.16, 0, 0]);
      g.fill();
      if (kind === 1) { g.beginPath(); g.ellipse(x + w / 2, top, w * 0.72, w * 0.24, 0, 0, 7); g.fill(); }
      if (kind === 2) { g.fillRect(x + w / 2 - 2, top - w * 0.7, 4, w * 0.7); g.fillStyle = neon; g.beginPath(); g.arc(x + w / 2, top - w * 0.7, 6, 0, 7); g.fill(); }
      if (lamps) {
        g.shadowColor = neon;
        g.shadowBlur = 16;
        g.fillStyle = neon;
        g.fillRect(x + w * 0.12, top + (kind === 0 ? w * 0.5 : 14), w * 0.76, 4);
        if (kind === 3) g.fillRect(x + w * 0.46, top + 24, 5, h * 0.5);
        g.shadowBlur = 0;
        for (let wy = top + w * 0.5 + 14; wy < street - 8; wy += 15) for (let wx = x + w * 0.16; wx < x + w * 0.8; wx += 13) {
          if (rng.next() > lamps) continue;
          g.globalAlpha = rng.range(0.45, 1);
          g.fillStyle = rng.next() < 0.6 ? "#ffe9a8" : neon;
          g.fillRect(wx, wy, 6, 7);
        }
        g.globalAlpha = 1;
      }
      x += w + rng.range(-8, wide * 0.4);
    }
  };
  row(m.far, 90, 300, 74, 0);
  row(m.mid, 60, 215, 84, 0.3);
  row(m.near, 30, 115, 96, 0.42);
  g.fillStyle = m.floor;
  g.fillRect(0, street - 2, W, H);
  return hang(c);
}

const FLOOR = `
uniform float time; uniform vec3 base, haze; varying vec2 p;
float hash(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
/** Distance to the edge of a hexagon, and which hexagon it is. */
vec3 hexagon(vec2 q){
  vec2 s = vec2(1., 1.7320508), a = mod(q, s) - s * .5, b = mod(q - s * .5, s) - s * .5, g = dot(a, a) < dot(b, b) ? a : b, k = abs(g);
  return vec3(.5 - max(dot(k, s * .5), k.x), floor((q - g) * 2. + .5));
}
void main(){
  float r = length(p - vec2(0., .1)), far = smoothstep(-9., -27., p.y), wide = fwidth(r) * 1.2 + .012;
  vec3 h = hexagon(p * .78), cyan = vec3(.1, .82, 1.), pink = vec3(1., .16, .68), gold = vec3(1., .72, .1);
  float cell = hash(h.yz), side = smoothstep(-5., 5., p.x + sin(p.y) * 1.2);
  vec3 neon = mix(cyan, pink, side), c = base * (.75 + .5 * cell);
  c = mix(c, base * 2.1, smoothstep(6.4, 1., r) * .6);
  // Current runs outwards through the joints, tile by tile.
  float wave = pow(.5 + .5 * sin(r * 1.3 - time * 1.9 + cell * 1.5), 6.), joint = smoothstep(wide * 1.6, 0., h.x - .012);
  c += neon * joint * (.16 + wave * .95) * (1. - far);
  float lit = step(.86, hash(h.yz + floor(time * .35 + cell * 7.))) * smoothstep(0., .3, h.x) * (.5 + .5 * sin(time * .35 * 6.2832 + cell * 44.));
  c += neon * max(lit, 0.) * .4 * (1. - far);
  // The ring they fight in.
  float ring = smoothstep(wide * 2.4, 0., abs(r - 5.6)) + .6 * smoothstep(wide * 1.6, 0., abs(r - 5.25));
  float dash = step(.4, fract((atan(p.y - .1, p.x) / 6.2832) * 30. + time * .12));
  c += gold * ring * (.5 + .5 * dash) + gold * exp(-abs(r - 5.6) * 3.) * .13;
  // The city, upside down in the wet.
  c += haze * smoothstep(-3., -16., p.y) * (.35 + .2 * sin(p.x * 2.3) * sin(p.x * .7));
  gl_FragColor = vec4(mix(c, haze, far * .8), 1.);
  #include <colorspace_fragment>
}`;
const PLASMA = `
uniform float time; varying vec3 n, v;
float hash(vec3 q){ return fract(sin(dot(q, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 q){ vec3 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f);
  vec2 e = vec2(0., 1.);
  return mix(mix(mix(hash(i), hash(i + e.yxx), f.x), mix(hash(i + e.xyx), hash(i + e.yyx), f.x), f.y), mix(mix(hash(i + e.xxy), hash(i + e.yxy), f.x), mix(hash(i + e.xyy), hash(i + 1.), f.x), f.y), f.z); }
void main(){
  float face = max(dot(normalize(n), normalize(v)), 0.);
  vec3 q = normalize(n) * 2.4 + vec3(0., 0., time * .35);
  float a = abs(noise(q + noise(q * 1.8 + time * .3)) - .5), b = abs(noise(q * 2.1 + 7. - time * .2) - .5);
  float arc = smoothstep(.07, .0, a) + .6 * smoothstep(.05, .0, b);
  vec3 c = mix(vec3(.16, .05, .62), vec3(.5, .16, .95), 1. - face) + vec3(.35, .95, 1.) * arc + vec3(1., .86, .4) * smoothstep(.75, 1., face) * .95;
  c += vec3(.4, .9, 1.) * pow(1. - face, 2.6) * 1.3;
  gl_FragColor = vec4(min(c, vec3(1.)), 1.);
  #include <colorspace_fragment>
}`;

/** A forked bolt between two points, thinner towards its end. */
function bolt(from: Vector3, to: Vector3, seed: number, wide: number, jag = 0.16) {
  const rng = createRng(seed), n = 12, long = from.distanceTo(to);
  const at = Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n, k = i && i < n ? long * jag * Math.sin(u * Math.PI) : 0;
    return from.clone().lerp(to, u).add(new Vector3(rng.range(-k, k), rng.range(-k, k) * 0.4, rng.range(-k, k) * 0.3));
  });
  return new TubeGeometry(new CatmullRomCurve3(at, false, "catmullrom", 0.02), 48, wide, 5);
}

/** Now and then the storm lets go, far behind the towers. It fades in and out: nothing here ever strobes. */
function Storm() {
  const all = useRef<Mesh[]>([]), light = useDrawn(() => glow("#e9dcff", "#8f6bff55")), halo = useRef<Mesh>(null);
  const bolts = useMemo(() => [[-13, -10.5, 3], [8, 10.2, 9], [-2.5, -5, 21]].map(([a, b, s]) => bolt(new Vector3(a, 17, -30), new Vector3(b, 3.6, -30), s, 0.075)), []);
  useEffect(() => () => bolts.forEach((b) => b.dispose()), [bolts]);
  const still = useMemo(calm, []);
  useFrame(({ clock }) => {
    const every = 7, t = (still ? 0.16 : clock.elapsedTime + 4.2) % every, turn = still ? 0 : Math.floor((clock.elapsedTime + 4.2) / every) % bolts.length;
    const power = Math.min(1, t / 0.16) * Math.max(0, 1 - Math.max(0, t - 0.3) / 0.9);
    all.current.forEach((m, i) => { m.visible = i === turn && power > 0; (m.material as MeshBasicMaterial).opacity = power; });
    halo.current!.position.x = [-12, 9, -4][turn];
    (halo.current!.material as MeshBasicMaterial).opacity = power * 0.5;
  });
  return (
    <>
      {bolts.map((g, i) => <mesh key={i} ref={(m) => { if (m) all.current[i] = m; }} geometry={g}><meshBasicMaterial color="#f3ecff" transparent fog={false} toneMapped={false} /></mesh>)}
      <mesh ref={halo} position={[-12, 11, -30.5]} scale={22}><planeGeometry /><meshBasicMaterial map={light} transparent opacity={0} depthWrite={false} blending={AdditiveBlending} fog={false} toneMapped={false} /></mesh>
    </>
  );
}

const METAL: [string, string, string] = ["#1d1c4e", "#4a4a9c", "#a9b4ff"];
/** Lightning, caught in a ball and held up by two prongs. */
function StormBall({ time }: { time: { value: number } }) {
  const light = useDrawn(() => glow("#c9f6ff", "#8a5cff66")), arcs = useRef<Group>(null), still = useMemo(calm, []);
  const plasma = useMemo(() => new ShaderMaterial({
    uniforms: { time }, fragmentShader: PLASMA, toneMapped: false,
    vertexShader: "varying vec3 n, v; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -m.xyz; gl_Position = projectionMatrix * m; }",
  }), [time]);
  const [foot, prong, sparks] = useMemo(() => [
    turned([[1.35, 0], [1.3, 0.16], [0.95, 0.26], [0.8, 0.5], [0.62, 0.6], [0, 0.62]], METAL),
    [-1, 1].map((d) => new TubeGeometry(new CatmullRomCurve3([[0.3, 0.4], [1.25, 1.0], [1.62, 2.1], [1.18, 3.15]].map(([x, y]) => new Vector3(x * d, y, 0))), 30, 0.13, 10)),
    [-1, 1].flatMap((d) => [3, 4, 5].map((s) => bolt(new Vector3(1.18 * d, 3.15, 0), new Vector3(0.45 * d, 2.75, 0.5), s * 7 + d, 0.028, 0.3))),
  ], []);
  useEffect(() => () => { plasma.dispose(); foot.dispose(); [...prong, ...sparks].forEach((g) => g.dispose()); }, [plasma, foot, prong, sparks]);
  useFrame(() => { const on = still ? 0 : Math.floor(time.value * 3); arcs.current!.children.forEach((c, i) => { c.visible = i % 3 === (on + (i > 2 ? 1 : 0)) % 3; }); });
  return (
    <group position={[2.5, -0.05, -8.2]} scale={1.12}>
      <Halo map={light} size={9} at={[0, 2, -0.6]} />
      <mesh geometry={foot}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
      {prong.map((g, i) => <mesh key={i} geometry={g}><meshBasicMaterial color={i ? "#7f7fe0" : "#5a58b8"} toneMapped={false} /></mesh>)}
      {[-1, 1].map((d) => <mesh key={d} position={[1.18 * d, 3.15, 0]}><sphereGeometry args={[0.2, 18, 12]} /><meshBasicMaterial color="#ffe45c" toneMapped={false} /></mesh>)}
      <mesh position-y={2} material={plasma}><sphereGeometry args={[1.12, 48, 32]} /></mesh>
      <group ref={arcs}>{sparks.map((g, i) => <mesh key={i} geometry={g}><meshBasicMaterial color="#e6fbff" toneMapped={false} /></mesh>)}</group>
    </group>
  );
}

/** Crystals that grew where the lightning came down. */
function Crystals({ count }: { count: number }) {
  const all = useRef<InstancedMesh>(null);
  const shard = useMemo(() => {
    const g = new ConeGeometry(0.5, 1, 5, 1).toNonIndexed().translate(0, 0.5, 0), pos = g.attributes.position, out = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { const k = 0.3 + pos.getY(i) * 0.75, face = [1, 0.72, 0.5, 0.62, 0.88][Math.floor(i / 3) % 5]; out.set([k * face, k * face, Math.min(1, k * face + 0.12)], i * 3); }
    g.setAttribute("color", new BufferAttribute(out, 3));
    return g;
  }, []);
  useEffect(() => () => shard.dispose(), [shard]);
  useLayoutEffect(() => {
    const rng = createRng(44), o = new Object3D(), c = new Color();
    const beds = [[-5.4, -3.4], [5.6, -3.1], [-3.5, -7.6], [-7.6, -6.4], [7.2, -6.8], [0.2, -11], [-10.5, -3.6], [10.8, -4.4]];
    for (let i = 0; i < count; i++) {
      const [x, z] = beds[i % beds.length], a = rng.range(0, 6.28), d = rng.range(0, 0.85), h = rng.range(0.9, 2.3) * (1.15 - d * 0.75);
      o.position.set(x + Math.cos(a) * d, -0.1, z + Math.sin(a) * d * 0.7);
      o.rotation.set(Math.sin(a) * d * 0.5, a, -Math.cos(a) * d * 0.6);
      o.scale.set(h * 0.4, h, h * 0.4);
      o.updateMatrix();
      all.current!.setMatrixAt(i, o.matrix);
      all.current!.setColorAt(i, c.set(["#7fe9ff", "#b79bff", "#ff8fe6"][(i % beds.length) % 3]).offsetHSL(rng.range(-0.03, 0.03), 0, 0));
    }
    all.current!.instanceMatrix.needsUpdate = true;
  }, [count]);
  return <instancedMesh ref={all} args={[shard, undefined, count]} frustumCulled={false} raycast={() => null}><meshBasicMaterial vertexColors toneMapped={false} /></instancedMesh>;
}

// [x, z, height, lean]
const LAMPS: [number, number, number, number][] = [[-6.9, -4.6, 4.2, 0.9], [7.4, -4.8, 4.6, -0.9], [-4.6, -9.4, 5, 0.7], [11, -7, 5.4, -1]];
/** Street lamps that grew like plants, a bulb on the end of every stem. */
function Lamps() {
  const maps = [useDrawn(() => glow("#dffcff", "#2fd6ff66")), useDrawn(() => glow("#ffe2f8", "#ff4fc866")), useDrawn(() => glow("#fffbe0", "#ffc83a66"))];
  const all = useRef<Group>(null), still = useMemo(calm, []);
  const stems = useMemo(() => LAMPS.flatMap(([, , h, lean], i) => [[1, 1], [0.72, -0.75], [0.5, 0.95]].map(([tall, d], k) => {
    const end = new Vector3(lean * d, h * tall, 0);
    return { lamp: i, end, hue: (i + k) % 3, g: new TubeGeometry(new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(0, h * tall * 0.55, 0), new Vector3(lean * d * 0.55, h * tall * 1.04, 0), end]), 30, 0.06, 7) };
  })), []);
  useEffect(() => () => stems.forEach((s) => s.g.dispose()), [stems]);
  useFrame(({ clock }) => { if (!still) all.current!.children.forEach((c, i) => { c.rotation.z = Math.sin(clock.elapsedTime * 0.8 + i) * 0.018; }); });
  return (
    <group ref={all}>
      {LAMPS.map(([x, z], i) => (
        <group key={x} position={[x, 0, z]}>
          {stems.filter((s) => s.lamp === i).map((s) => (
            <group key={s.end.y}>
              <mesh geometry={s.g}><meshBasicMaterial color="#5b57b4" toneMapped={false} /></mesh>
              <group position={s.end}>
                <Halo map={maps[s.hue]} size={2.1} at={[0, -0.14, 0]} />
                <mesh position-y={-0.14}><sphereGeometry args={[0.24, 18, 14]} /><meshBasicMaterial color={["#b8f7ff", "#ffb8ee", "#fff0a0"][s.hue]} toneMapped={false} /></mesh>
              </group>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}

/** A charged pad to stand on, with a bright rim. */
export function Pad({ at, r, h, colour }: { at: [number, number]; r: number; h: number; colour: string }) {
  const body = useMemo(() => turned([[r * 1.18, 0], [r * 1.18, h * 0.3], [r * 0.98, h * 0.45], [r * 0.98, h * 0.72], [r * 1.06, h * 0.8], [r, h]], METAL), [r, h]);
  useEffect(() => () => body.dispose(), [body]);
  return (
    <group position={[at[0], 0, at[1]]}>
      <mesh geometry={body}><meshBasicMaterial vertexColors toneMapped={false} side={DoubleSide} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={h}><circleGeometry args={[r, 40]} /><meshBasicMaterial color="#4b4fae" toneMapped={false} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={h + 0.004} receiveShadow><circleGeometry args={[r, 40]} /><shadowMaterial color="#0c0b34" opacity={0.5} depthWrite={false} /></mesh>
      {[[r * 0.94, h + 0.01, 0.035], [r * 1.0, h * 0.58, 0.045]].map(([ring, y, w]) => (
        <mesh key={y} rotation-x={Math.PI / 2} position-y={y}><torusGeometry args={[ring, w, 10, 56]} /><meshBasicMaterial color={colour} toneMapped={false} /></mesh>
      ))}
    </group>
  );
}

export function Voltara({ phase }: { phase: DayPart }) {
  const mood = MOOD[phase] ?? MOOD.night!, time = useMemo(() => ({ value: 0 }), []), still = useMemo(calm, []);
  const painting = useMemo(() => paintCity(phase, mood), [phase, mood]);
  const floor = useMemo(() => new ShaderMaterial({
    uniforms: { time, base: { value: new Color(mood.floor) }, haze: { value: new Color(mood.near) } }, fragmentShader: FLOOR, toneMapped: false,
    vertexShader: "varying vec2 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }",
  }), [time, mood]);
  useEffect(() => () => painting.dispose(), [painting]);
  useEffect(() => () => floor.dispose(), [floor]);
  useFrame((_, dt) => { if (!still) time.value += Math.min(dt, 0.05); });
  return (
    <>
      <color attach="background" args={[mood.sky[0]]} />
      <fog attach="fog" args={[mood.mid, 17, 52]} />
      <Sky painting={painting} top={mood.sky[0]} />
      <Storm />
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, -8]} material={floor}><planeGeometry args={[110, 50]} /></mesh>
      <FloorShadow phase={phase} colour="#0a0830" opacity={0.55} />
      <StormBall time={time} />
      <Crystals count={56} />
      <Lamps />
      <Sparkles position={[0, 1.7, -3]} count={46} scale={[11, 3.4, 7]} size={5} speed={still ? 0 : 0.7} color="#8ff4ff" opacity={0.9} />
    </>
  );
}
