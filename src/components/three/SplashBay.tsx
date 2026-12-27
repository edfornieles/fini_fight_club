/** The Beach Cup's world: warm sand, a rolling sea, palms, and a giant clam holding a pearl that lights the bay. */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DoubleSide, type Group, type InstancedMesh, Object3D, PlaneGeometry, Shape, ShaderMaterial, ShapeGeometry, TubeGeometry, Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createRng } from "../../game/rng";
import { type DayPart, isDark, partLight } from "../../lib/dayparts";
import { calm, draw, FloorShadow, glow, Halo, Sky, turned, useDrawn } from "./diorama";
import { hang, paintedSky, paintSky, paintTint } from "./PaintedMeadow";

type Water = { deep: string; mid: string; shallow: string; glint: string };
const DAY: Water = { deep: "#2f8fd0", mid: "#35b9cf", shallow: "#8ff0dc", glint: "#ffffff" };
const DUSK: Water = { deep: "#8376b8", mid: "#c98fae", shallow: "#ffcfae", glint: "#fff0b8" };
const EVENING: Water = { deep: "#3b4389", mid: "#5a62a8", shallow: "#a99ad0", glint: "#ffd9c0" };
const NIGHT: Water = { deep: "#1f3b78", mid: "#2c64a0", shallow: "#6fc9d8", glint: "#d8f4ff" };
const WATER: Partial<Record<DayPart, Water>> = { golden: DUSK, dusk: DUSK, first: DUSK, evening: EVENING, night: NIGHT };

function paintBay(phase: DayPart, water: Water) {
  const { c, g, W, H, horizon, rng } = paintSky(phase);
  const sky = paintedSky(phase), at = W * 0.425;
  // The sun, or the moon, low over the water.
  const night = isDark(phase), y = horizon - (night ? 330 : phase === "day" ? 420 : 150), r = night ? 52 : 74;
  const shine = g.createRadialGradient(at, y, r * 0.6, at, y, 460);
  shine.addColorStop(0, night ? "#dfeaffaa" : "#fff6cbdd");
  shine.addColorStop(1, night ? "#dfeaff00" : "#fff0b800");
  g.fillStyle = shine;
  g.fillRect(at - 460, y - 460, 920, 920);
  g.fillStyle = night ? "#f4f6ff" : "#fffbe6";
  g.beginPath();
  g.arc(at, y, r, 0, 7);
  g.fill();
  // Islands far out: rounded humps, each with a bright side.
  const far = new Color(water.deep).lerp(new Color(sky[2]), 0.35), lit = far.clone().lerp(new Color(sky[2]), 0.4);
  for (const [x, w, h] of [[1130, 200, 120], [1290, 120, 70], [2290, 150, 165], [2420, 230, 95], [3100, 260, 130], [500, 300, 110], [3700, 180, 90]]) {
    for (const [colour, k] of [[far, 1], [lit, 0.72]] as const) {
      g.fillStyle = "#" + colour.getHexString();
      g.beginPath();
      g.ellipse(x - (1 - k) * w * 0.5, horizon + 58, w * k, (h + 58) * k, 0, Math.PI, 0);
      g.fill();
    }
  }
  const sea = g.createLinearGradient(0, horizon + 40, 0, H);
  sea.addColorStop(0, "#" + new Color(water.deep).lerp(new Color(sky[2]), 0.3).getHexString());
  sea.addColorStop(0.2, water.deep);
  g.fillStyle = sea;
  g.fillRect(0, horizon + 50, W, H);
  g.fillStyle = water.glint;
  for (let i = 0; i < 90; i++) {
    g.globalAlpha = rng.range(0.25, 0.8);
    g.fillRect(at + rng.range(-1, 1) * 130 - 20, horizon + 52 + rng.next() * 14, rng.range(12, 60), 2);
  }
  g.globalAlpha = 1;
  return hang(c);
}

const SAND = `
uniform float time; uniform vec3 deep, mid, shallow, glint, tint, haze; varying vec2 p;
#define C(r, g, b) pow(vec3(r, g, b), vec3(2.2))
float hash(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
/** How far up the beach this spot is. Below zero is under water. */
float land(vec2 q){
  float shore = q.y + 6.3 + .55 * sin(q.x * .42 + .6) + .16 * sin(q.x * 1.3);
  float a = 1.7 - length((q - vec2(2.6, -10.4)) / vec2(1.25, .8)), b = 1.5 - length((q - vec2(-3.7, -11.6)) / vec2(1.3, .8));
  return max(shore, max(a, b));
}
void main(){
  float far = smoothstep(-14., -30., p.y), n = noise(p * vec2(.7, 1.1)) * .6 + noise(p * vec2(2.3, 3.7)) * .4;
  float up = land(p) + (n - .5) * .25, tide = .22 * sin(time * .7) + .1 * sin(time * .43 + p.x * .5), wet = up - tide;
  // Sand, combed into soft ripples by the wind.
  vec3 sand = mix(C(.93, .72, .42), C(1., .88, .62), smoothstep(.2, .75, n));
  float comb = sin(p.y * 7. + sin(p.x * 1.1 + p.y * .6) * 1.6 + n * 5.);
  sand = mix(sand, C(1., .95, .76), smoothstep(.55, .95, comb) * .5);
  sand = mix(sand, C(.86, .62, .37), smoothstep(-.7, -.98, comb) * .3);
  sand = mix(sand, C(1., .95, .78), smoothstep(1.1, .3, length((p - vec2(0., .2)) / vec2(6.1, 3.7))) * .45);
  sand *= tint * mix(.74, 1., smoothstep(.0, .75, up - .3));
  // Sea: shallow to deep, with painted strokes of light running in towards the shore.
  float d = -wet;
  vec3 sea = mix(shallow, mid, smoothstep(.0, 2.4, d)); sea = mix(sea, deep, smoothstep(2.5, 14., d));
  float run = sin(p.y * 2.1 + noise(vec2(p.x * .45, p.y * .8 + time * .12)) * 6. + time * .9);
  sea = mix(sea, glint, smoothstep(.82, .97, run) * noise(p * vec2(1.3, 3.) + time * .2) * .75 * (1. - far));
  float path = exp(-pow((p.x + 9.6 * smoothstep(0., -32., p.y)) / 2.6, 2.));
  sea = mix(sea, glint, path * step(.62, noise(vec2(p.x * 2.4, p.y * 5. - time * .8))) * .7 * (1. - far * .6));
  // Three lines of foam, always on their way in.
  float roll = fract(d * .55 + time * .09), lace = noise(p * 5. + time * .3);
  float foam = smoothstep(.16, .0, abs(d - .06) - lace * .09) + smoothstep(.12, .02, roll) * smoothstep(2.6, .2, d) * step(.35, lace) * .8;
  vec3 c = mix(sand, sea, smoothstep(-.02, .04, d));
  c = mix(c, mix(vec3(1.), tint, .45), clamp(foam, 0., 1.) * step(-.12, d));
  gl_FragColor = vec4(mix(c, haze, far * .55), 1.);
  #include <colorspace_fragment>
}`;

function Shore({ water, tint, haze }: { water: Water; tint: string; haze: string }) {
  const floor = useMemo(() => new ShaderMaterial({
    uniforms: { time: { value: 0 }, deep: { value: new Color(water.deep) }, mid: { value: new Color(water.mid) }, shallow: { value: new Color(water.shallow) }, glint: { value: new Color(water.glint) }, tint: { value: new Color(tint) }, haze: { value: new Color(haze) } },
    vertexShader: "varying vec2 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: SAND, toneMapped: false,
  }), [water, tint, haze]);
  useEffect(() => () => floor.dispose(), [floor]);
  const still = useMemo(calm, []);
  useFrame((_, dt) => { if (!still) floor.uniforms.time.value += Math.min(dt, 0.05); });
  return <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, -8]} material={floor}><planeGeometry args={[110, 50]} /></mesh>;
}

/** Colours a shape from one end to the other. */
function shaded(g: BufferGeometry, at: (x: number, y: number, z: number) => Color) {
  const pos = g.attributes.position, out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) at(pos.getX(i), pos.getY(i), pos.getZ(i)).toArray(out, i * 3);
  return g.setAttribute("color", new BufferAttribute(out, 3));
}

/** One palm leaf, drawn as a rib with long leaflets. */
const frond = () => draw(256, (g, s) => {
  for (let i = 0; i < 26; i++) for (const d of [-1, 1]) {
    const x = 6 + i * 9.2, reach = Math.sin(Math.min(1, (i + 3) / 27) * Math.PI) * 108 + 10;
    g.fillStyle = d < 0 ? "#ffffff" : "#cfd6c4";
    g.beginPath();
    g.moveTo(x, s / 2 - 2 * d);
    g.quadraticCurveTo(x + 16, s / 2 + d * reach * 0.6, x + 34, s / 2 + d * reach);
    g.quadraticCurveTo(x + 24, s / 2 + d * reach * 0.45, x + 13, s / 2);
    g.fill();
  }
  g.fillStyle = "#fffbe0";
  g.fillRect(0, s / 2 - 3, s - 14, 6);
});

// [x, z, height, lean]
const PALMS: [number, number, number, number][] = [[-6.6, -3.9, 5, 0.9], [-9.4, -5.4, 6, -0.5], [7.2, -4.2, 5.4, -1], [10.2, -5.6, 6.2, 0.6], [-3.9, -11.6, 4.2, 0.8], [13.6, -4.4, 5.6, -0.7]];
function Palms({ tint }: { tint: string }) {
  const map = useDrawn(frond), still = useMemo(calm, []), crowns = useRef<(Group | null)[]>([]);
  const crown = useMemo(() => {
    const dark = new Color("#2f8a5a"), lit = new Color("#b9e063"), parts = Array.from({ length: 15 }, (_, i) => {
      const low = i % 3 === 0, a = (i / 15) * Math.PI * 2 * 2 + (low ? 0.3 : 0), g = new PlaneGeometry(1, 1, 8, 2);
      g.rotateX(-Math.PI / 2).translate(0.5, 0, 0);
      const pos = g.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const u = pos.getX(k), side = pos.getZ(k), reach = low ? 1.65 : 2.05;
        pos.setXYZ(k, u * reach * (1 - u * 0.12), (low ? -0.05 : 0.95 * u) - (low ? 1.2 : 1.75) * u * u - Math.abs(side) * 0.35, side * 0.95);
      }
      shaded(g, (x, y) => dark.clone().lerp(lit, Math.min(1, Math.max(0, (low ? 0.05 : 0.45) + y * 0.9 + x * 0.12))));
      return g.rotateY(a);
    });
    const g = mergeGeometries(parts)!;
    parts.forEach((x) => x.dispose());
    return g;
  }, []);
  const trunks = useMemo(() => PALMS.map(([, , h, lean]) => {
    const line = new CatmullRomCurve3([new Vector3(0, -0.1, 0), new Vector3(lean * 0.15, h * 0.35, 0), new Vector3(lean * 0.55, h * 0.72, 0), new Vector3(lean, h, 0)]);
    const g = new TubeGeometry(line, 40, 0.13, 9), a = new Color("#8a5a3c"), b = new Color("#d9a56c");
    return shaded(g, (x, y) => a.clone().lerp(b, 0.35 + 0.35 * Math.sin(y * 17) + (x < (line.getPoint(Math.min(1, Math.max(0, y / h))).x) ? 0.3 : -0.15)));
  }), []);
  useEffect(() => () => { crown.dispose(); trunks.forEach((t) => t.dispose()); }, [crown, trunks]);
  useFrame(({ clock }) => {
    if (still) return;
    const t = clock.elapsedTime;
    crowns.current.forEach((c, i) => c?.rotation.set(Math.sin(t * 0.9 + i) * 0.04, Math.sin(t * 0.6 + i * 2) * 0.05, Math.sin(t * 1.1 + i * 1.7) * 0.05));
  });
  return (
    <>
      {PALMS.map(([x, z, h, lean], i) => (
        <group key={x} position={[x, 0, z]}>
          <mesh geometry={trunks[i]}><meshBasicMaterial vertexColors color={tint} toneMapped={false} /></mesh>
          <group ref={(g) => { crowns.current[i] = g; }} position={[lean, h, 0]}>
            <mesh geometry={crown} scale={h / 5}><meshBasicMaterial map={map} vertexColors color={tint} alphaTest={0.45} side={DoubleSide} toneMapped={false} /></mesh>
            {[[0.16, -0.16, 0.14], [-0.17, -0.2, 0.1], [0.02, -0.26, 0.2]].map(([a, b, c]) => (
              <mesh key={a} position={[a, b, c]}><sphereGeometry args={[0.15, 14, 10]} /><meshBasicMaterial color={new Color("#7a4a2c").multiply(new Color(tint))} toneMapped={false} /></mesh>
            ))}
          </group>
          <mesh rotation-x={-Math.PI / 2} position={[0.4, 0.012, 0.1]} scale={[1.5, 0.6, 1]}>
            <circleGeometry args={[1, 24]} /><meshBasicMaterial color="#b0703e" transparent opacity={0.3} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/** Half a clam: a fan of deep ribs, cream inside the grooves. */
function fan() {
  const A = 64, R = 18, at: number[] = [], index: number[] = [], c = new Color(), colours: number[] = [], [deep, coral, cream] = ["#d9567a", "#ff9a8c", "#fff0d6"].map((x) => new Color(x));
  for (let i = 0; i <= A; i++) for (let k = 0; k <= R; k++) {
    const u = (i / A) * 2 - 1, v = k / R, a = u * 1.25, rib = Math.cos(u * Math.PI * 7), r = v * (1 + rib * 0.055 * v);
    at.push(Math.sin(a) * r * 1.5, Math.cos(a) * r * 1.35, -Math.sin(v * Math.PI * 0.8) * 0.42 * (1 - u * u * 0.55) + rib * 0.055 * v);
    c.copy(deep).lerp(coral, Math.min(1, v * 0.7 + (rib + 1) * 0.28)).lerp(cream, Math.max(0, v - 0.72) * 2.6 + Math.max(0, rib - 0.55) * 0.5);
    colours.push(c.r, c.g, c.b);
    if (i < A && k < R) { const q = i * (R + 1) + k; index.push(q, q + R + 1, q + 1, q + 1, q + R + 1, q + R + 2); }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(colours), 3));
  g.setIndex(index);
  return g;
}
function GreatClam({ tint, dark }: { tint: string; dark: boolean }) {
  const half = useMemo(fan, []), pearl = useRef<Group>(null), light = useDrawn(() => glow("#fff4fb", "#ff9fd05a"));
  const ball = useMemo(() => turned([...Array(25)].map((_, i) => [Math.sin((i / 24) * Math.PI) * 0.62, -Math.cos((i / 24) * Math.PI) * 0.62] as [number, number]), ["#e79bd0", "#ffe3ee", "#ffffff"]), []);
  useEffect(() => () => { half.dispose(); ball.dispose(); }, [half, ball]);
  useFrame(({ clock }) => { pearl.current!.position.y = 1.02 + (calm() ? 0 : Math.sin(clock.elapsedTime * 1.1) * 0.07); });
  const shell = <meshBasicMaterial vertexColors color={tint} side={DoubleSide} toneMapped={false} />;
  return (
    <group position={[2.6, 0.05, -10.2]} scale={1.75} rotation-y={-0.16}>
      <mesh geometry={half} position={[0, 0.28, -0.45]} rotation-x={-0.2}>{shell}</mesh>
      <mesh geometry={half} position={[0, 0.3, -0.5]} rotation-x={Math.PI / 2 + 0.12} scale={[1, 1, 0.8]}>{shell}</mesh>
      <group ref={pearl}>
        <Halo map={light} opacity={dark ? 0.95 : 0.42} size={5.6} at={[0, 0, -0.3]} />
        <mesh geometry={ball}><meshBasicMaterial vertexColors fog={false} toneMapped={false} /></mesh>
      </group>
    </group>
  );
}

const starfish = () => {
  const s = new Shape();
  for (let i = 0; i <= 60; i++) { const a = (i / 60) * Math.PI * 2, r = 0.62 + 0.38 * Math.cos(a * 5); (i ? s.lineTo : s.moveTo).call(s, Math.sin(a) * r, Math.cos(a) * r); }
  return new ShapeGeometry(s);
};
/** Starfish on the sand and a striped umbrella: somebody was having a nice day before all this. */
function Things({ tint }: { tint: string }) {
  const all = useRef<InstancedMesh>(null), star = useMemo(starfish, []);
  const shade = useMemo(() => {
    const g = new ConeGeometry(1.5, 0.62, 32, 6, true).toNonIndexed(), a = new Color("#ff6f61"), b = new Color("#fff6e4"), pos = g.attributes.position, out = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i += 3) {
      const x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, z = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3, t = Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 8) % 2 ? a : b;
      for (let k = 0; k < 3; k++) t.clone().multiplyScalar(x < 0 ? 1 : 0.86).toArray(out, (i + k) * 3);
    }
    g.setAttribute("color", new BufferAttribute(out, 3));
    return g;
  }, []);
  useEffect(() => () => { star.dispose(); shade.dispose(); }, [star, shade]);
  useLayoutEffect(() => {
    const rng = createRng(5), o = new Object3D(), c = new Color(), spots = [[-2.5, -1.7], [2.9, -2.2], [-4.2, 0.4], [4.4, 0.7], [-1.2, -3.6], [1.5, -4.4], [-3.4, -4.1], [5.6, -1.6], [-5.6, -1.3]];
    spots.forEach(([x, z], i) => {
      o.position.set(x, 0.02, z);
      o.rotation.set(-Math.PI / 2, 0, rng.range(0, 6));
      o.scale.setScalar(rng.range(0.13, 0.22));
      o.updateMatrix();
      all.current!.setMatrixAt(i, o.matrix);
      all.current!.setColorAt(i, c.set(["#ff8a5c", "#ff6f8e", "#ffc04d"][i % 3]));
    });
    all.current!.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <>
      <instancedMesh ref={all} args={[star, undefined, 9]} raycast={() => null}><meshBasicMaterial color={tint} toneMapped={false} /></instancedMesh>
      <group position={[5, 0, -3]} rotation-z={-0.16}>
        <mesh position-y={1.15}><cylinderGeometry args={[0.045, 0.045, 2.4, 10]} /><meshBasicMaterial color={new Color("#fff1d8").multiply(new Color(tint))} toneMapped={false} /></mesh>
        <mesh geometry={shade} position-y={2.25}><meshBasicMaterial vertexColors color={tint} side={DoubleSide} toneMapped={false} /></mesh>
      </group>
    </>
  );
}

/** A tower out of a bucket, flat enough on top to stand on. */
export function SandTower({ at, r, h, tint = "#ffffff" }: { at: [number, number]; r: number; h: number; tint?: string }) {
  const [wall, teeth] = useMemo(() => {
    const tones: [string, string, string] = ["#b9783f", "#eebd74", "#ffe6ac"], n = 11, cut = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2, g = new BoxGeometry(r * 0.3, 0.1, 0.12);
      return g.translate(0, h - 0.07, r * 1.02).rotateY(a);
    }), t = mergeGeometries(cut)!, [dark, light] = [new Color("#d29a56"), new Color("#ffe6ac")];
    cut.forEach((x) => x.dispose());
    return [turned([[r * 1.45, 0], [r * 1.28, 0.05], [r * 1.12, h * 0.4], [r * 1.02, h * 0.92], [r, h]], tones), shaded(t, (x, y) => dark.clone().lerp(light, (x < 0 ? 0.6 : 0.2) + (y - h) * 3 + 0.3))];
  }, [r, h]);
  useEffect(() => () => { wall.dispose(); teeth.dispose(); }, [wall, teeth]);
  return (
    <group position={[at[0], 0, at[1]]}>
      <mesh geometry={wall}><meshBasicMaterial vertexColors color={tint} side={DoubleSide} toneMapped={false} /></mesh>
      <mesh geometry={teeth}><meshBasicMaterial vertexColors color={tint} toneMapped={false} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={h}><circleGeometry args={[r, 40]} /><meshBasicMaterial color={new Color("#fbd792").multiply(new Color(tint))} toneMapped={false} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={h + 0.004} receiveShadow><circleGeometry args={[r, 40]} /><shadowMaterial color="#7a4a3c" opacity={0.4} depthWrite={false} /></mesh>
    </group>
  );
}

/** A little castle nobody has stepped on yet. */
function Castle({ tint }: { tint: string }) {
  const flag = useMemo(() => new CylinderGeometry(0.015, 0.015, 0.5), []);
  useEffect(() => () => flag.dispose(), [flag]);
  return (
    <group position={[-4.7, 0, -3.1]}>
      <SandTower at={[0, 0]} r={0.36} h={0.95} tint={tint} />
      <SandTower at={[-0.62, 0.22]} r={0.26} h={0.6} tint={tint} />
      <SandTower at={[0.58, 0.3]} r={0.24} h={0.5} tint={tint} />
      <mesh geometry={flag} position-y={1.2}><meshBasicMaterial color="#fff1d8" toneMapped={false} /></mesh>
      <mesh position={[0.13, 1.36, 0]}><planeGeometry args={[0.26, 0.16]} /><meshBasicMaterial color="#ff6f61" side={DoubleSide} toneMapped={false} /></mesh>
    </group>
  );
}

export function SplashBay({ phase }: { phase: DayPart }) {
  const water = WATER[phase] ?? DAY, tint = paintTint(phase), sky = paintedSky(phase);
  const painting = useMemo(() => paintBay(phase, water), [phase, water]);
  useEffect(() => () => painting.dispose(), [painting]);
  return (
    <>
      <color attach="background" args={[sky[0]]} />
      <fog attach="fog" args={[partLight(phase).fog, 17, 52]} />
      <Sky painting={painting} top={sky[0]} />
      <Shore water={water} tint={tint} haze={sky[2]} />
      <FloorShadow phase={phase} colour="#8a4f3c" opacity={0.36} />
      <GreatClam tint={tint} dark={isDark(phase)} />
      <Palms tint={tint} />
      <Things tint={tint} />
      <Castle tint={tint} />
      <Sparkles position={[0, 1.6, -4]} count={isDark(phase) ? 44 : 24} scale={[11, 3, 7]} size={5} speed={calm() ? 0 : 0.35} color={isDark(phase) ? "#9ff4ff" : "#fff6d0"} opacity={0.9} />
    </>
  );
}
