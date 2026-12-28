/** My Guys: a small wooden hall on the edge of the meadow, painted flat like the meadow is, with no lights on it.
 *  The paper doors stand open. Nothing in here belongs to one game. */
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, type Group, InstancedMesh, MathUtils, Object3D, RepeatWrapping, Shape, SRGBColorSpace } from "three";
import { createRng } from "../../game/rng";
import { MAX_ENERGY, type SnackKind } from "../../game/energy";
import type { DayPhase } from "../../lib/daylight";
import { Food } from "./OfferingShrine";
import { PaintedMeadow } from "./PaintedMeadow";

type V = [number, number, number];
const BACK = -3.6, TOP = 5.1, RAIL = 3.55;
/** Top of a cushion, and the grass outside. */
export const SEAT = 0.085, GRASS = -0.34;
const INSIDE: Record<DayPhase, string> = { day: "#ffffff", dusk: "#ffdcbc", night: "#a59bc9" };
const WOOD = "#8a5a3f", DEEP = "#5f3b2d", LIGHT = "#b27c55";

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

/** Tatami: woven rush mats with dark cloth edges, in the classic staggered layout. */
const paintTatami = () => canvasTex(512, 512, (g) => {
  const rng = createRng(3);
  const mat = (x: number, y: number, w: number, h: number) => {
    g.fillStyle = "#cdbf7c"; g.fillRect(x, y, w, h);
    const across = w > h;
    for (let i = 0; i < (across ? h : w); i += 3) {
      g.fillStyle = `rgba(${i % 6 ? "120,110,50" : "255,250,200"},${rng.range(0.06, 0.16)})`;
      across ? g.fillRect(x, y + i, w, 1.5) : g.fillRect(x + i, y, 1.5, h);
    }
    g.fillStyle = "#3d4a3a";
    across ? (g.fillRect(x, y, w, 7), g.fillRect(x, y + h - 7, w, 7)) : (g.fillRect(x, y, 7, h), g.fillRect(x + w - 7, y, 7, h));
    g.strokeStyle = "rgba(70,55,20,0.35)"; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
  };
  mat(0, 0, 256, 128); mat(256, 0, 128, 256); mat(384, 0, 128, 256); mat(0, 128, 256, 128);
  mat(0, 256, 128, 256); mat(128, 256, 128, 256); mat(256, 256, 256, 128); mat(256, 384, 256, 128);
}, [4.5, 3.2]);

/** Shoji: paper lit from behind by the afternoon sun, with a bamboo garden's shadow. */
const paintShoji = () => canvasTex(512, 1024, (g) => {
  const sun = g.createRadialGradient(330, 300, 40, 300, 420, 900);
  sun.addColorStop(0, "#fffbe8"); sun.addColorStop(0.5, "#ffefc6"); sun.addColorStop(1, "#f2cf98");
  g.fillStyle = sun; g.fillRect(0, 0, 512, 1024);
  const rng = createRng(11);
  g.fillStyle = "rgba(120,140,90,0.22)";
  for (let s = 0; s < 3; s++) {
    const x = 60 + s * 170 + rng.range(-20, 20);
    g.fillRect(x, 0, 9, 1024);
    for (let y = 60; y < 1024; y += rng.range(120, 170)) {
      g.fillRect(x - 3, y, 15, 5);
      for (let k = 0; k < 4; k++) {
        g.save(); g.translate(x + 5, y + 4); g.rotate(rng.range(-2.6, -0.5) * (k % 2 ? -1 : 1));
        g.beginPath(); g.ellipse(46, 0, 48, 9, 0, 0, 7); g.fill(); g.restore();
      }
    }
  }
  g.strokeStyle = "#7a5238"; g.lineWidth = 7;
  for (let x = 0; x <= 512; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1024); g.stroke(); }
  for (let y = 0; y <= 1024; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
});

/** Blossom drifting slowly down through the light. */
function Petals({ count }: { count: number }) {
  const ref = useRef<InstancedMesh>(null);
  const seeds = useMemo(() => { const r = createRng(9); return Array.from({ length: count }, () => [r.range(-6, 6), r.range(0, 5), r.range(-3, 3), r.range(0.15, 0.4), r.range(0, 6)]); }, [count]);
  const o = useMemo(() => new Object3D(), []);
  useLayoutEffect(() => { const c = new Color(); for (let i = 0; i < count; i++) ref.current!.setColorAt(i, c.set(i % 3 ? "#ffc2d6" : "#fff0f5")); }, [count]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, m = ref.current!;
    seeds.forEach(([x, y, z, v, p], i) => {
      const h = 5 - ((y + t * v) % 5);
      o.position.set(x + Math.sin(t * 0.6 + p) * 0.5, h, z + Math.cos(t * 0.4 + p) * 0.3);
      o.rotation.set(t + p, t * 0.7 + p, p);
      o.scale.set(0.05, 0.035, 1);
      o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} raycast={() => null} frustumCulled={false}>
      <circleGeometry args={[1, 6]} />
      <meshBasicMaterial side={DoubleSide} toneMapped={false} />
    </instancedMesh>
  );
}


const mix = (a: string, b: string, k: number) => "#" + new Color(a).lerp(new Color(b), k).getHexString();
const Flat = ({ c, tint }: { c: string; tint: string }) => <meshBasicMaterial color={new Color(c).multiply(new Color(tint))} toneMapped={false} />;
/** A clan's colour, strong enough for cloth. */
const cloth = (c: string) => {
  const h = { h: 0, s: 0, l: 0 }, k = new Color(c);
  k.getHSL(h, SRGBColorSpace);
  return "#" + k.setHSL(h.h, Math.min(0.85, h.s), Math.min(h.l, 0.74), SRGBColorSpace).getHexString();
};
let glow: CanvasTexture | null = null;
const paintGlow = () => canvasTex(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,200,110,1)"); r.addColorStop(0.35, "rgba(255,176,84,.42)"); r.addColorStop(1, "rgba(255,150,60,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});
const Glow = ({ at, size, power }: { at: V; size: number; power: number }) => (
  <sprite position={at} scale={size} raycast={() => null}>
    <spriteMaterial map={(glow ??= paintGlow())} opacity={power} transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
  </sprite>
);
const Box = ({ at, size, c, tint, turn }: { at: V; size: V; c: string; tint: string; turn?: V }) => <mesh position={at} rotation={turn}><boxGeometry args={size} /><Flat c={c} tint={tint} /></mesh>;

const paintBoards = () => canvasTex(1024, 1024, (g) => {
  const rng = createRng(8);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = rng.pick(["#7d5139", "#845740", "#764b35", "#8a5c43"]); g.fillRect(i * 128, 0, 128, 1024);
    for (let k = 0; k < 16; k++) { g.globalAlpha = 0.3; g.strokeStyle = rng.pick(["#6a412e", "#9a6a4c", "#5f3b2d"]); g.lineWidth = rng.range(2, 7); const x = i * 128 + rng.range(8, 120); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rng.range(-9, 9), 340, x + rng.range(-9, 9), 680, x, 1024); g.stroke(); }
    g.globalAlpha = 1; g.fillStyle = "#4a2d23"; g.fillRect(i * 128, 0, 5, 1024);
  }
}, [2.2, 1.2]);
const paintWall = () => canvasTex(512, 512, (g) => {
  const rng = createRng(21), f = g.createLinearGradient(0, 0, 0, 512); f.addColorStop(0, "#d9b98d"); f.addColorStop(1, "#f0d9ae"); g.fillStyle = f; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 240; i++) { g.globalAlpha = 0.16; g.fillStyle = rng.pick(["#fff0cf", "#c79e6e", "#e8c896"]); g.beginPath(); g.ellipse(rng.range(0, 512), rng.range(0, 512), rng.range(16, 60), rng.range(8, 24), rng.range(-0.4, 0.4), 0, 7); g.fill(); }
});

function Lamp({ at, lit, tint, n }: { at: V; lit: number; tint: string; n: number }) {
  const g = useRef<Group>(null); useFrame(({ clock }) => { g.current!.rotation.z = Math.sin(clock.elapsedTime * 0.8 + n) * 0.04; });
  return <group ref={g} position={at}><mesh position-y={-0.45}><cylinderGeometry args={[0.012, 0.012, 0.9, 6]} /><Flat c={DEEP} tint={tint} /></mesh>
    <group position-y={-1.25}><mesh scale={[1, 1.2, 1]}><sphereGeometry args={[0.32, 28, 20]} /><meshBasicMaterial color={mix("#fbe3b4", "#ffd27a", lit)} toneMapped={false} /></mesh>
      {[-0.24, -0.12, 0, 0.12, 0.24].map((y) => <mesh key={y} position-y={y} rotation-x={Math.PI / 2}><torusGeometry args={[Math.sqrt(0.1024 - (y / 1.2) ** 2) + 0.002, 0.008, 6, 40]} /><meshBasicMaterial color="#d69a4e" toneMapped={false} /></mesh>)}
      {[0.38, -0.38].map((y) => <mesh key={y} position-y={y}><cylinderGeometry args={[0.15, 0.15, 0.07, 20]} /><Flat c={DEEP} tint={tint} /></mesh>)}<Glow at={[0, 0, 0.35]} size={2.6} power={0.2 + lit * 0.45} /></group></group>;
}
/** How much energy they have left, in five stitches along the front of the cushion. */
const LIGHTS = Array.from({ length: MAX_ENERGY }, (_, i) => i);
function Cushion({ at, colour, tint, energy }: { at: V; colour: string; tint: string; energy: number }) {
  const s = useMemo(() => { const s = new Shape(), w = 0.62, r = 0.2; s.moveTo(-w + r, -w); s.lineTo(w - r, -w); s.quadraticCurveTo(w, -w, w, -w + r); s.lineTo(w, w - r); s.quadraticCurveTo(w, w, w - r, w); s.lineTo(-w + r, w); s.quadraticCurveTo(-w, w, -w, w - r); s.lineTo(-w, -w + r); s.quadraticCurveTo(-w, -w, -w + r, -w); return s; }, []);
  return <group position={at}><mesh rotation-x={-Math.PI / 2} position-y={0.004} scale={1.12}><shapeGeometry args={[s]} /><meshBasicMaterial color="#4a3a20" transparent opacity={0.25} depthWrite={false} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position-y={0.02}><extrudeGeometry args={[s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.03, bevelSegments: 5 }]} /><Flat c={mix(colour, "#3c2348", 0.22)} tint={tint} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position-y={0.083}><shapeGeometry args={[s]} /><Flat c={colour} tint={tint} /></mesh>
    {LIGHTS.map((i) => <mesh key={i} position={[(i - (MAX_ENERGY - 1) / 2) * 0.2, 0.05, 0.673]}><planeGeometry args={[0.13, 0.026]} /><meshBasicMaterial color={i < energy ? mix(colour, "#fff6d2", 0.72) : mix(colour, "#2b1a38", 0.45)} toneMapped={false} /></mesh>)}</group>;
}
/** Where the things on the table stand, left to right. The last place is the Pantry's sign. */
const TABLE = 0.72;
export function places(n: number) {
  const gap = Math.min(0.52, 2.9 / (n + 1.6)), sign = 0.74, wide = n * gap + sign;
  return { gap, wide: wide + 0.24, sign: wide / 2 - sign / 2, xs: Array.from({ length: n }, (_, i) => -wide / 2 + gap * (i + 0.5)) };
}
export const onTable = (n: number, i: number) => (places(n).xs[i] ?? 0) * TABLE;
export type OnTable = { kind: SnackKind; n: number };
const paper = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => canvasTex(w, h, draw);
/** The low red table: one of each treat you have, with how many on a paper tag, and the way to the Pantry for more. */
function Table({ at, tint, treats, held, onTreat, onPantry }: { at: V; tint: string; treats: OnTable[]; held: SnackKind | null; onTreat: (kind: SnackKind) => void; onPantry: () => void }) {
  const { gap, wide, sign, xs } = places(treats.length);
  return (
    <group position={at} scale={TABLE}>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.006, 0]} scale={[wide / 1.5, 0.45, 1]}><circleGeometry args={[0.9, 32]} /><meshBasicMaterial color="#4a3a20" transparent opacity={0.28} depthWrite={false} /></mesh>
      <Box at={[0, 0.24, 0]} size={[wide, 0.06, 0.5]} c="#c8372d" tint={tint} />
      <Box at={[0, 0.2, 0.235]} size={[wide, 0.05, 0.04]} c="#8f2420" tint={tint} />
      {[-1, 1].map((k) => <Box key={k} at={[k * (wide / 2 - 0.1), 0.1, 0]} size={[0.07, 0.2, 0.42]} c="#7a1d1b" tint={tint} />)}
      {treats.map((t, i) => <Standing key={t.kind} {...t} x={xs[i]} gap={gap} late={i * 0.07} held={held === t.kind} tint={tint} onPress={() => onTreat(t.kind)} />)}
      <PantrySign x={sign} tint={tint} onPress={onPantry} />
    </group>
  );
}
/** One treat. It drops onto the table when it's new there, and floats up when you take it. */
function Standing({ kind, n, x, gap, late, held, tint, onPress }: OnTable & { x: number; gap: number; late: number; held: boolean; tint: string; onPress: () => void }) {
  const g = useRef<Group>(null), y = useRef(1.1), wait = useRef(late), size = Math.min(0.42, gap * 0.92);
  const map = useMemo(() => paper(128, 96, (c) => { c.fillStyle = "#fff4d9"; c.beginPath(); c.roundRect(4, 0, 120, 92, [6, 6, 20, 20]); c.fill(); c.fillStyle = "#4a2413"; c.font = '700 62px "Familjen Grotesk"'; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(String(n), 64, 50, 104); }), [n]);
  useEffect(() => () => map.dispose(), [map]);
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05), o = g.current!; if ((wait.current -= dt) > 0) return;
    y.current = MathUtils.damp(y.current, held ? 0.26 : 0, 10, dt); o.position.y = 0.27 + y.current + (held ? Math.sin(clock.elapsedTime * 3) * 0.03 : 0);
    o.rotation.y = held ? o.rotation.y + dt * 1.6 : MathUtils.damp(o.rotation.y % (Math.PI * 2), 0, 8, dt);
  });
  return (
    <group position-x={x} onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onPress(); }} onPointerOver={point} onPointerOut={unpoint}>
      <mesh position={[0, 0.42, 0.05]}><boxGeometry args={[gap, 0.62, 0.5]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      {held && n > 0 && <Glow at={[0, 0.72, -0.2]} size={1.3} power={0.8} />}
      <group ref={g} position-y={1.4} visible={n > 0}><Food kind={kind} size={size} /></group>
      <mesh position={[0, 0.165, 0.262]} rotation-z={(x * 7) % 0.12}><planeGeometry args={[0.24, 0.18]} /><meshBasicMaterial map={map} color={tint} transparent toneMapped={false} /></mesh>
    </group>
  );
}
function PantrySign({ x, tint, onPress }: { x: number; tint: string; onPress: () => void }) {
  const map = useMemo(() => paper(420, 230, (g) => {
    g.fillStyle = "#5f3b2d"; g.beginPath(); g.roundRect(4, 4, 412, 222, 26); g.fill(); g.fillStyle = "#e9c893"; g.beginPath(); g.roundRect(18, 18, 384, 194, 16); g.fill();
    g.fillStyle = "#3d2438"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = '700 98px "Familjen Grotesk"'; g.fillText("Pantry", 210, 84);
    g.lineWidth = 13; g.lineCap = g.lineJoin = "round"; g.strokeStyle = "#3d2438"; g.beginPath(); g.moveTo(140, 168); g.lineTo(276, 168); g.moveTo(248, 144); g.lineTo(276, 168); g.lineTo(248, 192); g.stroke();
  }), []);
  useEffect(() => () => map.dispose(), [map]);
  return <group position={[x, 0.27, 0]} onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onPress(); }} onPointerOver={point} onPointerOut={unpoint}>
    <mesh position={[0, 0.1, 0.05]}><boxGeometry args={[0.74, 0.7, 0.5]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
    <Box at={[0, 0.03, -0.02]} size={[0.3, 0.06, 0.16]} c={DEEP} tint={tint} />
    <group position-y={0.24} rotation-x={-0.12}><Box at={[0, 0, -0.03]} size={[0.6, 0.32, 0.04]} c={DEEP} tint={tint} /><mesh><planeGeometry args={[0.64, 0.35]} /><meshBasicMaterial map={map} color={tint} transparent toneMapped={false} /></mesh></group>
  </group>;
}
export const point = () => { document.body.style.cursor = "pointer"; };
export const unpoint = () => { document.body.style.cursor = ""; };

/** The team's name on a board under the big beam. */
function Plank({ text, tint, onPress }: { text: string; tint: string; onPress: () => void }) {
  const map = useMemo(() => canvasTex(1200, 340, (g) => {
    const rng = createRng(4); g.beginPath(); g.roundRect(8, 14, 1184, 312, 26); g.fillStyle = "#5f3b2d"; g.fill(); g.beginPath(); g.roundRect(30, 36, 1140, 268, 16); g.fillStyle = "#e9c893"; g.fill(); g.save(); g.clip();
    for (let i = 0; i < 46; i++) { g.globalAlpha = 0.35; g.strokeStyle = rng.pick(["#d3a66c", "#f4dcae", "#c9975f"]); g.lineWidth = rng.range(3, 12); const y = rng.range(10, 330); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(400, y + rng.range(-12, 12), 800, y + rng.range(-12, 12), 1200, y); g.stroke(); }
    g.restore(); g.fillStyle = "#3d2438"; g.textAlign = "center"; g.textBaseline = "middle"; let s = 196; do g.font = `700 ${s}px "Familjen Grotesk"`; while (g.measureText(text).width > 980 && (s -= 6)); g.fillText(text, 600, 178);
    // A very small pencil: press the board to change the name.
    g.translate(Math.min(1130, 600 + g.measureText(text).width / 2 + 46), 128); g.rotate(Math.PI / 4); g.globalAlpha = 0.6; g.lineWidth = 6; g.lineJoin = "round"; g.strokeStyle = "#3d2438"; g.beginPath(); g.moveTo(-9, -26); g.lineTo(9, -26); g.lineTo(9, 14); g.lineTo(0, 30); g.lineTo(-9, 14); g.closePath(); g.moveTo(-9, -14); g.lineTo(9, -14); g.stroke();
  }), [text]);
  useEffect(() => () => map.dispose(), [map]);
  return <mesh onClick={(e) => { e.stopPropagation(); onPress(); }} onPointerOver={point} onPointerOut={unpoint} position={[0, 4.33, BACK + 0.12]}><planeGeometry args={[2.5, 0.71]} /><meshBasicMaterial map={map} color={tint} transparent toneMapped={false} /></mesh>;
}
/** The nearest flowers are only big blobs from in here, so they go. */
function Garden({ phase }: { phase: DayPhase }) {
  const all = useRef<Group>(null);
  useLayoutEffect(() => {
    const o = new Object3D();
    all.current!.traverse((x) => {
      if (!(x instanceof InstancedMesh) || x.geometry.type !== "CircleGeometry") return;
      for (let i = 0; i < x.count; i++) {
        x.getMatrixAt(i, o.matrix);
        if (o.matrix.elements[14] > 1.2) x.setMatrixAt(i, o.matrix.makeScale(0, 0, 0));
      }
      x.instanceMatrix.needsUpdate = true;
    });
  }, []);
  return <group ref={all} position={[0, GRASS, -11.2]}><PaintedMeadow phase={phase} light /></group>;
}

export function DojoHall({ phase, half, name, onName, cushions, table, treats, held, onTreat, onPantry, children }: {
  phase: DayPhase;
  /** Half as wide as the way out. */
  half: number;
  /** On the board. Null while something else needs the room at the top. */
  name: string | null;
  onName: () => void;
  cushions: { at: [number, number]; colour: string; energy: number }[];
  /** Null while something else is in front. */
  table: V | null;
  treats: OnTable[];
  held: SnackKind | null;
  onTreat: (kind: SnackKind) => void;
  onPantry: () => void;
  children?: ReactNode;
}) {
  const t = INSIDE[phase], lit = phase === "day" ? 0 : phase === "dusk" ? 0.6 : 1, paper = phase === "night" ? "#6f7fc0" : phase === "dusk" ? "#ffcfa8" : "#ffffff";
  const maps = useMemo(() => [paintTatami(), paintShoji(), paintBoards(), paintWall()], []), [tatami, shoji, boards, wall] = maps;
  useEffect(() => () => maps.forEach((x) => x.dispose()), [maps]);
  const Door = ({ x, z = 0, w = 1.75 }: { x: number; z?: number; w?: number }) => <group position={[x, RAIL / 2, BACK + z]}><mesh><planeGeometry args={[w, RAIL]} /><meshBasicMaterial map={shoji} color={paper} toneMapped={false} /></mesh>
    {[-w / 2, w / 2].map((k) => <Box key={k} at={[k, 0, 0.02]} size={[0.09, RAIL, 0.06]} c={WOOD} tint={t} />)}<Box at={[0, -RAIL / 2 + 0.24, 0.02]} size={[w, 0.48, 0.05]} c={LIGHT} tint={t} /></group>;
  return (
    <group>
      <Garden phase={phase} />
      {/* floor, and a step of bare boards at the garden side */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0.9]}><planeGeometry args={[16, 9]} /><meshBasicMaterial map={tatami} color={new Color(mix(t, "#fff6e0", 0.15)).multiplyScalar(phase === "night" ? 1 : 1.22)} toneMapped={false} /></mesh>
      <Box at={[0, -0.02, BACK - 0.35]} size={[16, 0.12, 1.1]} c={LIGHT} tint={t} /><Box at={[0, -0.18, BACK - 0.92]} size={[16, 0.34, 0.06]} c={DEEP} tint={t} />
      <mesh rotation-x={-Math.PI / 2} position-y={0.012} receiveShadow><planeGeometry args={[14, 8]} /><shadowMaterial color="#4a3a20" opacity={0.34} depthWrite={false} /></mesh>
      <directionalLight castShadow intensity={0.001} position={[-5, 9, 4.6]} shadow-mapSize={[1024, 1024]} shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={7} shadow-camera-bottom={-7} shadow-camera-far={24} shadow-radius={3} />
      {/* doors */}
      {[-1, 1].map((k) => <group key={k}><Door x={k * (half + 0.75)} /><Door x={k * (half + 1.2)} z={-0.09} /><Door x={k * (half + 3.05)} /></group>)}
      {/* over the doors: a rail, a lattice, the big beam */}
      <Box at={[0, RAIL + 0.08, BACK + 0.06]} size={[16, 0.2, 0.26]} c={WOOD} tint={t} /><mesh position={[0, (RAIL + TOP) / 2 + 0.05, BACK]}><planeGeometry args={[16, TOP - RAIL]} /><meshBasicMaterial map={wall} color={mix(t, "#c49a70", 0.25)} toneMapped={false} /></mesh>
      {[-half - 2.05, half + 2.05].map((x) => <group key={x} position={[x, 4.32, BACK + 0.03]}><Box at={[0, 0, 0]} size={[2.5, 0.62, 0.03]} c={mix("#ffe9bd", "#ffc970", lit * 0.7)} tint={phase === "night" ? "#ffe2b0" : t} />{Array.from({ length: 13 }, (_, i) => <Box key={i} at={[-1.2 + i * 0.2, 0, 0.03]} size={[0.035, 0.62, 0.04]} c={WOOD} tint={t} />)}{[-0.32, 0, 0.32].map((y) => <Box key={y} at={[0, y, 0.035]} size={[2.56, 0.05, 0.05]} c={DEEP} tint={t} />)}</group>)}
      <Box at={[0, TOP - 0.1, BACK + 0.2]} size={[16, 0.34, 0.4]} c={DEEP} tint={t} />
      {[-half, half, 6.6, -6.6].map((x) => <group key={x}><Box at={[x, TOP / 2, BACK + 0.12]} size={[0.24, TOP, 0.24]} c={WOOD} tint={t} /><Box at={[x - 0.13, TOP / 2, BACK + 0.13]} size={[0.03, TOP, 0.24]} c={LIGHT} tint={t} /></group>)}
      {/* ceiling */}
      <mesh rotation-x={Math.PI / 2} position={[0, TOP, 0.9]}><planeGeometry args={[16, 9.4]} /><meshBasicMaterial map={boards} color={mix(t, "#d9b394", 0.35)} toneMapped={false} /></mesh>
      {[-1.9, -0.1, 1.7, 3.5].map((z) => <Box key={z} at={[0, TOP - 0.12, z]} size={[16, 0.24, 0.24]} c={DEEP} tint={t} />)}
      {[-1, 1].map((k) => <mesh key={k} position={[k * 7.2, TOP / 2, 0.6]} rotation-y={-k * Math.PI / 2}><planeGeometry args={[9, TOP]} /><meshBasicMaterial map={wall} color={mix(t, "#c49a70", 0.2)} toneMapped={false} /></mesh>)}
      {name && <Plank text={name} tint={mix(t, "#ffffff", 0.3)} onPress={onName} />}
      <Lamp at={[-half + 0.63, TOP - 0.2, -1.95]} lit={lit} tint={t} n={0} /><Lamp at={[half - 0.63, TOP - 0.2, -1.95]} lit={lit} tint={t} n={2} /><Lamp at={[-half - 2.25, TOP - 0.2, -1.95]} lit={lit} tint={t} n={3} /><Lamp at={[half + 2.25, TOP - 0.2, -1.95]} lit={lit} tint={t} n={5} />
      {cushions.map((c, i) => <Cushion key={i} at={[c.at[0], 0, c.at[1] + 0.02]} colour={cloth(c.colour)} energy={c.energy} tint={t} />)}
      {table && <Table at={table} tint={mix(t, "#ffffff", 0.25)} treats={treats} held={held} onTreat={onTreat} onPantry={onPantry} />}
      <Petals count={26} />
      {children}
      {lit > 0 && <color attach="background" args={[new Color("#1f2c6b")]} />}
    </group>
  );
}
