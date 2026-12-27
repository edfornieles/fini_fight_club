/** The hollow tree the three of them live in, painted the way the meadow is: no lights on it, every shade put there by hand. */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DoubleSide, type Group, InstancedMesh, MeshBasicMaterial, Object3D, RepeatWrapping, Shape, SRGBColorSpace, TubeGeometry, Vector3 } from "three";
import { createRng } from "../game/rng";
import { paintLeaves } from "../components/three/PaintedMeadow";
import { Food } from "../components/three/OfferingShrine";
import type { DayPhase } from "../lib/daylight";

export const TINT: Record<DayPhase, string> = { day: "#ffffff", dusk: "#ffdcc0", night: "#8296d6" };
const Z = -2.7, SUN = new Vector3(-0.55, 0.62, 0.56).normalize();
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How thick the trunk is at a height, in a direction (0 is towards you). */
function thick(y: number, a: number) {
  const roots = Math.exp(-y * 2.1) * (0.34 + 0.5 * Math.pow(0.5 + 0.5 * Math.cos(a * 5 + 2.6), 2)) * (0.35 + 0.65 * smooth(0.35, 0.9, Math.abs(Math.sin(a / 2)) * 1.6));
  return 1.42 - 0.12 * smooth(0, 2.4, y) + 0.3 * smooth(3.9, 5.2, y) + roots + 0.035 * Math.sin(a * 7 + y * 1.3);
}
/** A point on the bark, and which way it faces. */
export function onBark(x: number, y: number): { at: [number, number, number]; turn: number } {
  const a = Math.asin(Math.min(0.95, x / 1.32)), r = thick(y, a);
  return { at: [Math.sin(a) * r, y, Z + Math.cos(a) * r], turn: a * 0.85 };
}

function paintBark() {
  const c = document.createElement("canvas"), rng = createRng(19); c.width = 1024; c.height = 1024;
  const g = c.getContext("2d")!; g.fillStyle = "#a87c58"; g.fillRect(0, 0, 1024, 1024); g.lineCap = "round";
  for (let i = 0; i < 900; i++) {
    const x = rng.range(0, 1024), y = rng.range(-80, 1024), h = rng.range(60, 260), w = rng.range(4, 20), sway = rng.range(-16, 16);
    g.strokeStyle = rng.pick(["#8b6245", "#96694a", "#b98a63", "#c79a70", "#a27350", "#d3a87c"]); g.globalAlpha = rng.range(0.25, 0.6); g.lineWidth = w;
    for (const dx of [0, -1024, 1024]) { g.beginPath(); g.moveTo(x + dx, y); g.quadraticCurveTo(x + dx + sway, y + h / 2, x + dx, y + h); g.stroke(); }
  }
  for (let i = 0; i < 70; i++) { const x = rng.range(0, 1024), y = rng.range(0, 1024), h = rng.range(90, 300); g.globalAlpha = 0.5; g.strokeStyle = "#6e4a36"; g.lineWidth = rng.range(2.5, 6); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 14, y + h * 0.3, x - 14, y + h * 0.7, x + 4, y + h); g.stroke(); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4; return t;
}
const LOW = new Color("#7d6a8f"), HIGH = new Color("#fff1d6"), c0 = new Color();
/** Warm where the sun lands, violet where it doesn't. */
const lit = (n: Vector3, low = 0) => c0.copy(LOW).lerp(HIGH, smooth(-0.35, 0.85, n.dot(SUN)) * (1 - low)).multiplyScalar(1.06);

function shade(g: BufferGeometry, dark?: (p: Vector3) => number) {
  g.computeVertexNormals();
  const n = g.attributes.normal, p = g.attributes.position, col = new Float32Array(p.count * 3), v = new Vector3(), q = new Vector3();
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); lit(v.fromBufferAttribute(n, i), dark?.(q) ?? 0).toArray(col, i * 3); }
  g.setAttribute("color", new BufferAttribute(col, 3)); return g;
}
function trunk() {
  const R = 72, H = 60, pos: number[] = [], uv: number[] = [], ix: number[] = [];
  for (let j = 0; j <= H; j++) for (let i = 0; i <= R; i++) {
    const y = Math.pow(j / H, 1.25) * 6.2, a = (i / R) * Math.PI * 2 - Math.PI, r = thick(y, a);
    pos.push(Math.sin(a) * r, y - 0.03, Math.cos(a) * r); uv.push((i / R) * 3, y / 4.2);
    if (i < R && j < H) { const k = j * (R + 1) + i; ix.push(k, k + 1, k + R + 1, k + 1, k + R + 2, k + R + 1); }
  }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix);
  return shade(g, (p) => 0.55 * smooth(3.4, 5, p.y) + 0.3 * smooth(0.35, 0, p.y));
}
const BRANCHES: [number, number, number][][] = [
  [[-0.7, 3.9, 0.2], [-1.9, 4.5, 0.5], [-3.3, 4.75, 0.7], [-4.7, 5.3, 0.6]],
  [[0.7, 4.1, 0.2], [2, 4.6, 0.5], [3.4, 4.7, 0.7], [4.9, 5.25, 0.6]],
  [[-0.3, 4.6, 0.6], [-0.9, 5.6, 1], [-1.6, 6.6, 1]], [[0.4, 4.6, 0.6], [1, 5.6, 1], [1.7, 6.6, 1]],
];
function branch(pts: [number, number, number][]) {
  const curve = new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), g = new TubeGeometry(curve, 30, 1, 14), p = g.attributes.position, v = new Vector3();
  for (let i = 0; i <= 30; i++) { const at = curve.getPointAt(i / 30), r = 0.42 * (1 - (i / 30) * 0.72); for (let j = 0; j <= 14; j++) { const k = i * 15 + j; v.fromBufferAttribute(p, k).sub(at).multiplyScalar(r).add(at); p.setXYZ(k, v.x, v.y, v.z); } }
  return shade(g, () => 0.3);
}

const LEAF = [new Color("#2f6f52"), new Color("#4b9150"), new Color("#7cb84f"), new Color("#b9dc6c"), new Color("#dcee8c")];
const PUFFS: [number, number, number, number][] = [ // x, y, z, r
  [-5.3, 5.6, 0.2, 1.25], [-3.9, 5.5, 0.9, 1.15], [-2.5, 5.75, 1.25, 1.1], [-1.1, 6, 1.5, 1.05], [0.3, 6.1, 1.6, 1.1], [1.7, 5.9, 1.4, 1.1], [3.1, 5.65, 1.1, 1.15], [4.5, 5.5, 0.7, 1.2], [5.7, 5.7, 0.2, 1.15],
  [-4.4, 6.7, 0, 1.5], [-2.2, 7, 0.4, 1.6], [0.2, 7.4, 0.6, 1.7], [2.5, 7, 0.4, 1.6], [4.7, 6.7, 0, 1.5], [-1.2, 8.3, 0, 1.6], [1.5, 8.3, 0, 1.6],
];
function Crown({ tint }: { tint: string }) {
  const ref = useRef<InstancedMesh>(null), leaves = useMemo(paintLeaves, []);
  const cards = useMemo(() => {
    const rng = createRng(63), out: { p: Vector3; s: number; c: Color; r: number }[] = [];
    for (const [x, y, z, r] of PUFFS) for (let i = 0; i < 74; i++) {
      const v = new Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-0.4, 1)).normalize(), l = v.dot(SUN) * 0.75 + v.y * 0.25 + 0.42 + rng.range(-0.13, 0.13);
      out.push({ p: v.clone().multiplyScalar(r * rng.range(0.68, 1)).add(new Vector3(x, y, z)), s: r * rng.range(0.42, 0.7), r: rng.range(0, 6.28), c: LEAF[l > 1.0 ? 4 : l > 0.7 ? 3 : l > 0.36 ? 2 : l > 0.02 ? 1 : 0] });
    }
    return out.sort((a, b) => a.p.z - b.p.z);
  }, []);
  useLayoutEffect(() => { const o = new Object3D(); cards.forEach(({ p, s, c, r }, i) => { o.position.copy(p); o.rotation.set(0, 0, r); o.scale.setScalar(s * 1.5); o.updateMatrix(); ref.current!.setMatrixAt(i, o.matrix); ref.current!.setColorAt(i, c); }); ref.current!.instanceMatrix.needsUpdate = true; ref.current!.instanceColor!.needsUpdate = true; }, [cards]);
  return <instancedMesh ref={ref} args={[undefined, undefined, cards.length]} frustumCulled={false} raycast={() => null}><planeGeometry /><meshBasicMaterial map={leaves} color={tint} alphaTest={0.5} toneMapped={false} /></instancedMesh>;
}

export const mix = (a: string, b: string, k: number) => "#" + new Color(a).lerp(new Color(b), k).getHexString();
export const Flat = ({ c, tint, side }: { c: string; tint: string; side?: boolean }) => <meshBasicMaterial color={new Color(c).multiply(new Color(tint))} toneMapped={false} side={side ? DoubleSide : undefined} />;
/** The same colour, strong enough for paint on wood. */
export const paint = (c: string) => { const h = { h: 0, s: 0, l: 0 }, k = new Color(c); k.getHSL(h, SRGBColorSpace); return "#" + k.setHSL(h.h, Math.min(0.85, h.s), Math.min(h.l, 0.74), SRGBColorSpace).getHexString(); };
function glowTexture() { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,200,110,1)"); r.addColorStop(0.35, "rgba(255,176,84,.42)"); r.addColorStop(1, "rgba(255,150,60,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new CanvasTexture(c); }
let glow: CanvasTexture | null = null;
export const Glow = ({ at, size, power = 1 }: { at: [number, number, number]; size: number; power?: number }) => <sprite position={at} scale={size} raycast={() => null}><spriteMaterial map={(glow ??= glowTexture())} opacity={power} transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} /></sprite>;

/** One window each, in the colour they were painted on. After dark the lamp is on for whoever is up. */
function Window({ x, y, colour, tint, on, dark, size = 0.36 }: { x: number; y: number; colour: string; tint: string; on: boolean; dark: boolean; size?: number }) {
  const { at, turn } = onBark(x, y), rng = createRng(Math.round(x * 100 + 400)), deep = mix(colour, "#4a2f55", 0.28);
  const flowers = Array.from({ length: 13 }, () => [rng.range(-0.34, 0.34), rng.range(0.01, 0.15), rng.range(0.03, 0.14), rng.range(0.035, 0.06), rng.pick(["#fff", "#ffc4dc", "#fff2a8", colour])] as const);
  return (
    <group position={[at[0], at[1], at[2] + smooth(3.7, 4.2, y) * 0.16]} rotation-y={turn} rotation-x={smooth(3.7, 4.2, y) * 0.12} scale={size / 0.36}>
      <mesh position-z={-0.02}><torusGeometry args={[0.4, 0.085, 14, 44]} /><Flat c={deep} tint={tint} /></mesh>
      <mesh position-z={0.03}><torusGeometry args={[0.4, 0.052, 12, 44]} /><Flat c={colour} tint={tint} /></mesh>
      <mesh position-z={0.005}><circleGeometry args={[0.39, 40]} /><meshBasicMaterial color={on ? "#ffd684" : dark ? "#27306a" : new Color("#7fb7cf").multiply(new Color(tint))} toneMapped={false} /></mesh>
      {!on && <mesh position={[-0.1, 0.12, 0.012]} rotation-z={0.7}><planeGeometry args={[0.07, 0.34]} /><meshBasicMaterial color="#fff" transparent opacity={dark ? 0.12 : 0.5} toneMapped={false} /></mesh>}
      <mesh position-z={0.03}><boxGeometry args={[0.035, 0.76, 0.03]} /><Flat c={colour} tint={tint} /></mesh>
      <mesh position-z={0.03}><boxGeometry args={[0.76, 0.035, 0.03]} /><Flat c={colour} tint={tint} /></mesh>
      <group position={[0, -0.46, 0.09]}>
        <mesh><boxGeometry args={[0.8, 0.13, 0.17]} /><Flat c="#8a5f45" tint={tint} /></mesh>
        <mesh position={[0, 0.07, 0]}><boxGeometry args={[0.84, 0.025, 0.2]} /><Flat c="#b98a63" tint={tint} /></mesh>
        {Array.from({ length: 15 }, (_, i) => <mesh key={i} position={[-0.37 + i * 0.053, 0.09 + (i % 3) * 0.02, 0.05 + (i % 2) * 0.03]}><sphereGeometry args={[0.055, 8, 6]} /><Flat c={i % 2 ? "#5fa352" : "#7cb84f"} tint={tint} /></mesh>)}
        {flowers.map(([fx, fy, fz, s, c], i) => <mesh key={i} position={[fx, fy + 0.07, fz + 0.03]}><sphereGeometry args={[s, 10, 8]} /><Flat c={c} tint={tint} /></mesh>)}
      </group>
      {on && <Glow at={[0, 0, 0.3]} size={1.9} power={0.7} />}
    </group>
  );
}
const arch = (w: number, h: number) => { const s = new Shape(); s.moveTo(-w, 0); s.lineTo(-w, h - w); s.absarc(0, h - w, w, Math.PI, 0, true); s.lineTo(w, 0); s.closePath(); return s; };
function Door({ colour, tint, dark }: { colour: string; tint: string; dark: boolean }) {
  const { at } = onBark(0, 0.9), deep = mix(colour, "#3c2348", 0.38), shapes = useMemo(() => [arch(0.93, 2.36), arch(0.78, 2.2)], []);
  return (
    <group position={[0, 0, at[2]]}>
      <mesh position-z={-0.05}><extrudeGeometry args={[shapes[0], { depth: 0.12, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, curveSegments: 28 }]} /><Flat c="#6f4a37" tint={tint} /></mesh>
      <mesh position-z={0.115}><shapeGeometry args={[shapes[1], 28]} /><Flat c={colour} tint={tint} /></mesh>
      {[-0.52, -0.26, 0, 0.26, 0.52].map((x) => <mesh key={x} position={[x, 0.98 - Math.abs(x) * 0.25, 0.12]}><planeGeometry args={[0.02, 1.96 - Math.abs(x) * 0.6]} /><Flat c={deep} tint={tint} /></mesh>)}
      <mesh position={[0, 1.62, 0.13]}><circleGeometry args={[0.24, 32]} /><meshBasicMaterial color={dark ? "#ffd684" : new Color("#7fb7cf").multiply(new Color(tint))} toneMapped={false} /></mesh>
      <mesh position={[0, 1.62, 0.13]}><torusGeometry args={[0.24, 0.035, 10, 32]} /><Flat c={deep} tint={tint} /></mesh>
      <mesh position={[0.55, 0.95, 0.17]}><sphereGeometry args={[0.06, 14, 10]} /><Flat c="#ffd95f" tint={tint} /></mesh>
      <mesh position={[0, 0.02, 0.4]} scale={[1, 0.14, 0.5]}><sphereGeometry args={[1.05, 24, 12]} /><Flat c="#c9bca6" tint={tint} /></mesh>
    </group>
  );
}

/** The team's name, on a plank over the door. */
function Sign({ text, tint }: { text: string; tint: string }) {
  const map = useMemo(() => {
    const c = document.createElement("canvas"); c.width = 1024; c.height = 300; const g = c.getContext("2d")!, rng = createRng(4);
    g.beginPath(); g.moveTo(26, 44); g.quadraticCurveTo(512, 10, 1000, 38); g.quadraticCurveTo(1018, 150, 996, 258); g.quadraticCurveTo(512, 292, 30, 262); g.quadraticCurveTo(6, 150, 26, 44); g.closePath(); g.fillStyle = "#e9c893"; g.fill(); g.save(); g.clip();
    for (let i = 0; i < 46; i++) { g.globalAlpha = 0.35; g.strokeStyle = rng.pick(["#d3a66c", "#f4dcae", "#c9975f"]); g.lineWidth = rng.range(3, 12); const y = rng.range(10, 290); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(340, y + rng.range(-12, 12), 700, y + rng.range(-12, 12), 1024, y); g.stroke(); }
    g.restore(); g.globalAlpha = 1; g.fillStyle = "#3d2438"; g.textAlign = "center"; g.textBaseline = "middle"; let s = 172; do g.font = `700 ${s}px "Familjen Grotesk"`; while (g.measureText(text).width > 890 && (s -= 6)); g.fillText(text, 512, 158);
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
  }, [text]);
  const { at } = onBark(0, 2.72);
  return <group position={[0, 2.66, at[2] + 0.16]} rotation-z={-0.025}>
    <mesh position={[0.02, -0.03, -0.02]}><planeGeometry args={[1.72, 0.5]} /><meshBasicMaterial map={map} color="#4a3140" transparent toneMapped={false} /></mesh>
    <mesh><planeGeometry args={[1.7, 0.5]} /><meshBasicMaterial map={map} color={tint} transparent toneMapped={false} /></mesh></group>;
}

const LAMPS: [number, number, number, number, number, number][] = [[-5, 4.2, -0.6, -1.25, 3.95, -1.3], [1.25, 4.05, -1.3, 5, 4.25, -0.6]];
function Lights({ dark, tint }: { dark: boolean; tint: string }) {
  const { tubes, at } = useMemo(() => { const at: Vector3[] = [], tubes = LAMPS.map(([x, y, z, X, Y, Z2]) => { const c = new CatmullRomCurve3([new Vector3(x, y, z), new Vector3((x + X) / 2, Math.min(y, Y) - 0.62, (z + Z2) / 2 + 0.2), new Vector3(X, Y, Z2)]); [0.08, 0.22, 0.36, 0.5, 0.64, 0.78, 0.92].forEach((u) => at.push(c.getPoint(u))); return new TubeGeometry(c, 30, 0.012, 5); }); return { tubes, at }; }, []);
  return <>{tubes.map((g, i) => <mesh key={i} geometry={g}><Flat c="#4a4038" tint={tint} /></mesh>)}
    {at.map((p, i) => <group key={i} position={p}><mesh position-y={-0.1}><sphereGeometry args={[0.075, 14, 10]} /><meshBasicMaterial color={dark ? "#ffe6a8" : new Color("#fff3d2").multiply(new Color(tint))} toneMapped={false} /></mesh>{dark && <Glow at={[0, -0.1, 0.05]} size={0.95} power={0.55} />}</group>)}</>;
}
function Swing({ tint }: { tint: string }) {
  const g = useRef<Group>(null); useFrame(({ clock }) => { g.current!.rotation.x = Math.sin(clock.elapsedTime * 0.9) * 0.05; });
  return <group ref={g} position={[3.75, 4.75, -1.75]}>{[-0.42, 0.42].map((x) => <mesh key={x} position={[x, -1.95, 0]}><cylinderGeometry args={[0.02, 0.02, 3.9, 6]} /><Flat c="#c9a877" tint={tint} /></mesh>)}
    <mesh position-y={-3.9}><boxGeometry args={[1.1, 0.08, 0.36]} /><Flat c="#b07c52" tint={tint} /></mesh><mesh position={[0, -3.95, 0.02]}><boxGeometry args={[1.08, 0.05, 0.35]} /><Flat c="#7a5038" tint={tint} /></mesh></group>;
}
/** Friends' swaps come here. The flag is up when there is something in it. */
function Postbox({ tint, post }: { tint: string; post: boolean }) {
  return <group position={[-3.05, 0, -1.35]} rotation-y={0.3}><mesh position-y={0.5}><cylinderGeometry args={[0.05, 0.065, 1, 10]} /><Flat c="#8a5f45" tint={tint} /></mesh>
    <mesh position-y={1.1}><boxGeometry args={[0.52, 0.28, 0.4]} /><Flat c="#ff725a" tint={tint} /></mesh><mesh position-y={1.24} rotation-z={Math.PI / 2} rotation-y={0}><cylinderGeometry args={[0.2, 0.2, 0.52, 24]} /><Flat c="#ff8b72" tint={tint} /></mesh>
    <mesh position={[0, 1.12, 0.205]}><planeGeometry args={[0.32, 0.04]} /><Flat c="#8c2f2a" tint={tint} /></mesh>
    {post && <><mesh position={[0.3, 1.38, 0]}><boxGeometry args={[0.03, 0.46, 0.03]} /><Flat c="#fff" tint={tint} /></mesh><mesh position={[0.3, 1.56, 0.08]}><boxGeometry args={[0.03, 0.14, 0.18]} /><Flat c="#ffd95f" tint={tint} /></mesh><mesh position={[-0.02, 1.19, 0.22]} rotation-z={0.12}><planeGeometry args={[0.24, 0.16]} /><Flat c="#fff" tint={tint} /></mesh></>}</group>;
}
/** The treats you have, in a basket on the grass. */
function Basket({ at, tint }: { at: [number, number, number]; tint: string }) {
  return <group position={at}><mesh position={[0, 0.005, 0]} rotation-x={-Math.PI / 2} scale={[1, 0.62, 1]}><circleGeometry args={[0.52, 32]} /><meshBasicMaterial color="#1f4a4c" transparent opacity={0.3} depthWrite={false} /></mesh>
    <mesh position-y={0.13}><cylinderGeometry args={[0.36, 0.28, 0.26, 32, 1, true]} /><Flat c="#c98f56" tint={tint} side /></mesh>{[0.03, 0.1, 0.17].map((y) => <mesh key={y} position-y={y} rotation-x={Math.PI / 2}><torusGeometry args={[0.285 + y * 0.31, 0.022, 8, 40]} /><Flat c={y === 0.1 ? "#e0ad72" : "#ab7341"} tint={tint} /></mesh>)}
    <mesh position-y={0.26} rotation-x={Math.PI / 2}><torusGeometry args={[0.36, 0.035, 10, 40]} /><Flat c="#e5b87f" tint={tint} /></mesh><mesh position-y={0.18} rotation-x={-Math.PI / 2}><circleGeometry args={[0.34, 30]} /><Flat c="#7c5030" tint={tint} /></mesh>
    <group position={[-0.17, 0.14, 0.06]} rotation-z={0.25}><Food kind="berry" size={0.32} /></group><group position={[0.02, 0.17, -0.1]} rotation-z={-0.1}><Food kind="berry" size={0.3} /></group><group position={[0.18, 0.13, 0.08]} rotation-z={-0.3}><Food kind="acorn" size={0.32} /></group></group>;
}

export function HomeTree({ phase, colours, best, name, up, post, basket }: { phase: DayPhase; /** Theirs, in order. */ colours: string[]; best: string; name: string; /** Who is awake. */ up: boolean[]; post: boolean; basket: [number, number, number] }) {
  const tint = TINT[phase], dark = phase === "night", bark = useMemo(paintBark, []), body = useMemo(trunk, []), arms = useMemo(() => BRANCHES.map(branch), []);
  const wood = useMemo(() => new MeshBasicMaterial({ map: bark, vertexColors: true, color: tint, toneMapped: false }), [bark, tint]);
  useEffect(() => () => wood.dispose(), [wood]);
  const spots: [number, number][] = [[-0.76, 3.56], [0.02, 4.1], [0.78, 3.46]];
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0.9, 0.008, Z + 0.35]} scale={[3.4, 1.55, 1]}><circleGeometry args={[1, 48]} /><meshBasicMaterial color="#2f6a58" transparent opacity={0.36} depthWrite={false} toneMapped={false} /></mesh>
      <group position-z={Z}><mesh geometry={body} material={wood} />{arms.map((g, i) => <mesh key={i} geometry={g} material={wood} />)}<Crown tint={tint} /></group>
      <Door colour={paint(best)} tint={tint} dark={dark} />
      <Sign text={name} tint={mix(tint, "#ffffff", dark ? 0.35 : 0)} />
      {spots.map(([x, y], i) => <Window key={i} x={x} y={y} colour={paint(colours[i])} tint={mix(tint, "#ffffff", dark ? 0.15 : 0)} dark={dark} on={phase !== "day" && up[i]} size={0.32} />)}
      <Lights dark={dark} tint={tint} /><Swing tint={tint} /><Postbox tint={tint} post={post} /><Basket at={basket} tint={mix(tint, "#ffffff", dark ? 0.3 : 0)} />
      {dark && <><Glow at={[0, 1.7, -0.9]} size={4.6} power={0.4} /><mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 0.1]} scale={[3.2, 1.7, 1]}><circleGeometry args={[1, 40]} /><meshBasicMaterial color="#ffb45e" transparent opacity={0.08} depthWrite={false} blending={AdditiveBlending} toneMapped={false} /></mesh></>}
    </group>
  );
}
