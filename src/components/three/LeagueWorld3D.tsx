/** The leaderboard: three places to stand, in a world that belongs to the league.
 *  Acorn is an oak wood in autumn, with cut stumps under a golden acorn. Starlight is islands above the clouds, under a star.
 *  Coral Cove is under the water, with a golden shell where the sun comes in.
 *  Whoever is first stands highest. Painted flat, like the meadow and My Guys, with nothing to download. */
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, ExtrudeGeometry, LatheGeometry, MathUtils, Object3D, Shape, SRGBColorSpace, Vector2,
  type Group, type InstancedMesh, type Mesh, type MeshBasicMaterial, type PerspectiveCamera,
} from "three";
import { createRng } from "../../game/rng";
import { ArenaErrorBoundary } from "./ArenaErrorBoundary";
import { FiniModel } from "./FiniModel";

export type Spot = { key: string; tokenId: number; name: string; score: string; you?: boolean };
/** Whose league it is. */
export type World = "acorn" | "star" | "cove";
/** The dark around the letters. */
const INK: Record<World, string> = { acorn: "#3b1d10", star: "#2a1a63", cove: "#0a3247" };
const LIGHT: Record<World, { sky: [string, string, number]; rim: string }> = {
  acorn: { sky: ["#fff2d8", "#c98a52", 1.3], rim: "#ffc56b" }, star: { sky: ["#ffe9f4", "#b48ae0", 1.25], rim: "#ffb3dc" }, cove: { sky: ["#f2fffb", "#6cc7c9", 1.3], rim: "#9ff5ee" },
};
type V = [number, number, number];
type Place = { at: V; size: number };

const PLACES: Record<"wide" | "narrow", Place[]> = {
  narrow: [{ at: [0, 0.95, -1], size: 1 }, { at: [-1.34, -0.12, 0.35], size: 0.84 }, { at: [1.34, -0.42, 0.35], size: 0.84 }],
  wide: [{ at: [0, 0.8, -0.8], size: 1 }, { at: [-2.7, 0.08, 0.2], size: 0.88 }, { at: [2.7, -0.2, 0.2], size: 0.88 }],
};
/** Gold, moonlight and rose: what each place's star is made of. */
const METAL = [["#ffd95f", "#f0a42a"], ["#d5e4ff", "#8fa5e6"], ["#ffb79a", "#d9707c"]] as const;
const STILL = matchMedia("(prefers-reduced-motion: reduce)").matches;
const CLIPS = ["fin_superhappy_jumpwave", "fin_happy_jumpwave", "fin_neutral_wave"];

function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/** Paints once, and lets go of it when it leaves the screen. */
function usePaint(make: () => CanvasTexture, on: unknown[] = []) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const t = useMemo(make, on);
  useEffect(() => () => t.dispose(), [t]);
  return t;
}

function starShape(r: number, inner = 0.56) {
  const s = new Shape(), p = Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * inner : r; return new Vector2(Math.cos(a) * k, Math.sin(a) * k); });
  const mid = (a: Vector2, b: Vector2) => a.clone().add(b).multiplyScalar(0.5), first = mid(p[9], p[0]);
  s.moveTo(first.x, first.y);
  p.forEach((q, i) => { const m = mid(q, p[(i + 1) % 10]); s.quadraticCurveTo(q.x, q.y, m.x, m.y); });
  return s;
}

/** A heap of puffs painted a few times, each pass brighter and nearer the light. */
function cloud(g: CanvasRenderingContext2D, rng: ReturnType<typeof createRng>, x: number, y: number, w: number, tones: string[]) {
  const puffs = Array.from({ length: 64 }, () => { const t = rng.range(-1, 1); return [x + t * w * 0.5, y - rng.next() * (1 - t * t) * w * 0.3, w * rng.range(0.045, 0.1) * (1.25 - Math.abs(t) * 0.8)]; });
  tones.forEach((c, pass) => { g.fillStyle = c; for (const [px, py, r] of puffs) { g.beginPath(); g.arc(px, py - r * 0.26 * pass, r * (1 - pass * 0.14), 0, 7); g.fill(); } });
}
const paintSky = () => paint(2048, 2048, (g) => {
  const rng = createRng(12), f = g.createLinearGradient(0, 0, 0, 2048);
  [[0, "#1c1560"], [0.3, "#3c2a9c"], [0.52, "#8a4fc4"], [0.68, "#ef8fc0"], [0.8, "#ffc9a8"], [1, "#ffd9b0"]].forEach(([k, c]) => f.addColorStop(k as number, c as string));
  g.fillStyle = f; g.fillRect(0, 0, 2048, 2048);
  // A river of stars from corner to corner.
  for (let i = 0; i < 70; i++) { const t = rng.next(), x = t * 2048, y = 900 - t * 760 + rng.range(-90, 90), r = rng.range(70, 210), b = g.createRadialGradient(x, y, 0, x, y, r); b.addColorStop(0, rng.pick(["rgba(150,170,255,.13)", "rgba(255,160,230,.12)", "rgba(120,230,255,.09)"])); b.addColorStop(1, "rgba(150,170,255,0)"); g.fillStyle = b; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 900; i++) { const near = i % 3 === 0, t = rng.next(), x = near ? t * 2048 : rng.range(0, 2048), y = near ? 900 - t * 760 + rng.range(-130, 130) : Math.pow(rng.next(), 1.4) * 1250; g.globalAlpha = rng.range(0.35, 1) * Math.max(0, 1 - y / 1350); g.fillStyle = rng.pick(["#fff", "#fff3cf", "#cfe0ff", "#ffd9f0"]); g.beginPath(); g.arc(x, y, i % 40 === 0 ? 4 : rng.range(0.7, 2.2), 0, 7); g.fill(); }
  g.globalAlpha = 1;
  [[260, 1330, 520], [820, 1400, 420], [1310, 1350, 600], [1880, 1330, 480]].forEach(([x, y, w]) => cloud(g, rng, x, y, w, ["#a867bd", "#e58fc0", "#ffc3c4"]));
  [[120, 1520, 620], [700, 1560, 700], [1240, 1540, 560], [1760, 1560, 720]].forEach(([x, y, w]) => cloud(g, rng, x, y, w, ["#c47cc4", "#f7a9c4", "#ffdcc8"]));
});
const paintBank = (seed: number, tones: string[]) => () => paint(2048, 512, (g) => {
  const rng = createRng(seed);
  for (let x = -60; x < 2100; x += rng.range(170, 260)) cloud(g, rng, x, 380 + rng.range(-20, 50), rng.range(380, 560), tones);
  const f = g.createLinearGradient(0, 330, 0, 512); f.addColorStop(0, tones[2] + "00"); f.addColorStop(0.7, tones[2]); g.fillStyle = f; g.fillRect(0, 330, 2048, 182);
});
const paintGlow = () => paint(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,255,255,.45)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const paintRays = () => paint(1024, 1024, (g) => {
  g.translate(512, 512);
  for (let i = 0; i < 18; i++) { g.rotate((Math.PI * 2) / 18); const f = g.createRadialGradient(0, 0, 60, 0, 0, 512); f.addColorStop(0, "rgba(255,240,190,.75)"); f.addColorStop(1, "rgba(255,190,220,0)"); g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 512, -0.085, 0.085); g.fill(); }
});
/** The light a first place stands in. */
const paintBeam = () => paint(128, 512, (g) => {
  const f = g.createLinearGradient(0, 0, 0, 512); f.addColorStop(0, "rgba(255,236,170,0)"); f.addColorStop(0.35, "rgba(255,236,170,.55)"); f.addColorStop(1, "rgba(255,244,205,.95)"); g.fillStyle = f; g.fillRect(0, 0, 128, 512);
  g.globalCompositeOperation = "destination-in"; const s = g.createLinearGradient(0, 0, 128, 0); s.addColorStop(0, "rgba(0,0,0,0)"); s.addColorStop(0.5, "#000"); s.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = s; g.fillRect(0, 0, 128, 512);
});
const paintNumber = (n: number, ink: string) => () => paint(256, 256, (g) => {
  const f = g.createLinearGradient(0, 40, 0, 220); f.addColorStop(0, "#fffbe9"); f.addColorStop(0.5, METAL[n][0]); f.addColorStop(1, METAL[n][1]);
  g.font = '700 236px "Familjen Grotesk"'; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 30; g.strokeStyle = ink; g.strokeText(String(n + 1), 128, 140); g.fillStyle = f; g.fillText(String(n + 1), 128, 140);
});
const paintWords = (name: string, score: string, you: boolean | undefined, ink: string) => () => paint(768, 320, (g) => {
  g.textAlign = "center"; g.lineJoin = "round"; g.strokeStyle = ink;
  const put = (text: string, y: number, size: number, fill: string) => { let s = size; do g.font = `700 ${s}px "Familjen Grotesk"`; while (g.measureText(text).width > 700 && (s -= 4)); g.lineWidth = s * 0.26; g.strokeText(text, 384, y); g.fillStyle = fill; g.fillText(text, 384, y); };
  put(you ? "You" : name, 120, 104, you ? "#ffd95f" : "#ffffff"); put(score, 246, 104, "#ffffff");
});

/** Rock that hangs from the turf, wide at the top, with the evening on its edges. */
function rock(seed: number) {
  const pts = [[0.02, -2.15], [0.2, -1.8], [0.34, -1.35], [0.62, -0.95], [0.86, -0.5], [1.06, -0.2], [1.1, 0]].map(([x, y]) => new Vector2(x, y));
  const g = new LatheGeometry(pts, 18).toNonIndexed(), p = g.attributes.position as BufferAttribute, colour = new Float32Array(p.count * 3), c = new Color();
  const bump = (a: number, y: number) => 1 + 0.13 * Math.sin(a * 3 + seed + y * 3) + 0.09 * Math.sin(a * 7 + seed * 2 - y * 5);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = y > -0.05 ? 1 : bump(Math.atan2(z, x), y); p.setXYZ(i, x * k, y, z * k); }
  g.computeVertexNormals();
  const n = g.attributes.normal as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    c.set("#4a2f8f").lerp(new Color("#a874d6"), MathUtils.clamp(1 + p.getY(i) / 1.9, 0, 1)).lerp(new Color("#ffb3b8"), Math.max(0, n.getX(i) * 0.5 + n.getZ(i) * 0.12) * 0.75).lerp(new Color("#2f2270"), Math.max(0, -n.getX(i)) * 0.45);
    colour.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new BufferAttribute(colour, 3));
  return g;
}

function Turf({ seed }: { seed: number }) {
  const blades = useRef<InstancedMesh>(null), N = 210;
  useEffect(() => {
    const rng = createRng(seed), o = new Object3D(), c = new Color(), m = blades.current!;
    for (let i = 0; i < N; i++) {
      const a = rng.range(0, 6.283), r = i < 120 ? rng.range(0.95, 1.1) : rng.range(0.62, 1), h = rng.range(0.09, 0.2);
      o.position.set(Math.cos(a) * r, 0.04, Math.sin(a) * r); o.rotation.set(rng.range(-0.3, 0.3), 0, rng.range(-0.35, 0.35) - Math.cos(a) * 0.4); o.scale.set(0.045, h, 0.045); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, i % 13 === 0 ? c.set(rng.pick(["#ffd95f", "#ff9ed2", "#ffffff"])) : c.set("#43a98a").lerp(new Color("#b6ec8e"), rng.next()));
    }
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [seed]);
  return (
    <>
      <mesh position-y={-0.06}><cylinderGeometry args={[1.1, 1.13, 0.2, 40]} /><meshBasicMaterial color="#3f9a86" toneMapped={false} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.042}><circleGeometry args={[1.1, 40]} /><meshBasicMaterial color="#7fd08a" toneMapped={false} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0.1, 0.044, 0]} scale={0.8}><circleGeometry args={[1.1, 40]} /><meshBasicMaterial color="#9fe08f" toneMapped={false} /></mesh>
      <instancedMesh ref={blades} args={[undefined, undefined, N]} raycast={() => null}><coneGeometry args={[0.6, 1, 4]} /><meshBasicMaterial toneMapped={false} /></instancedMesh>
    </>
  );
}

const Glow = ({ map, at = [0, 0, 0], size, colour, power }: { map: CanvasTexture; at?: V; size: number; colour: string; power: number }) => (
  <sprite position={at} scale={size} raycast={() => null}><spriteMaterial map={map} color={colour} opacity={power} transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} /></sprite>
);

/** A floating rock with turf on it, and the place's star let into the grass. */
function Isle({ n }: { n: number }) {
  const stone = useMemo(() => rock(n * 2.1 + 1), [n]), dais = useMemo(() => new ExtrudeGeometry(starShape(0.86), { depth: 0.07, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 8 }), []);
  useEffect(() => () => { stone.dispose(); dais.dispose(); }, [stone, dais]);
  return (
    <>
      <mesh geometry={stone} position-y={-0.14}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
      <Turf seed={n + 5} />
      <mesh geometry={dais} rotation-x={-Math.PI / 2} position-y={0.05}><meshBasicMaterial color={METAL[n][0]} toneMapped={false} /></mesh>
      <mesh geometry={dais} rotation-x={-Math.PI / 2} position-y={0.03} scale={[1.06, 1.06, 0.9]}><meshBasicMaterial color={METAL[n][1]} toneMapped={false} /></mesh>
    </>
  );
}

// ── The acorn wood ──
const paintBark = (seed: number) => () => paint(1024, 1024, (g) => {
  const rng = createRng(seed), f = g.createLinearGradient(0, 0, 1024, 0);
  // Once round the trunk: the front is lit from the left, the back never seen.
  [[0, "#4a2b1c"], [0.12, "#b9743c"], [0.27, "#8a5230"], [0.42, "#5c3522"], [1, "#4a2b1c"]].forEach(([k, c]) => f.addColorStop(k as number, c as string));
  g.fillStyle = f; g.fillRect(0, 0, 1024, 1024); g.lineCap = "round";
  for (let i = 0; i < 170; i++) { const x = rng.range(0, 1024), y = rng.range(-200, 1000), h = rng.range(120, 420); g.globalAlpha = rng.range(0.2, 0.55); g.strokeStyle = rng.pick(["#3d2114", "#3d2114", "#d9934f", "#6d3e25"]); g.lineWidth = rng.range(3, 13); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + rng.range(-24, 24), y + h * 0.3, x + rng.range(-24, 24), y + h * 0.7, x, y + h); g.stroke(); }
  // Moss, thickest under the rim.
  for (let i = 0; i < 420; i++) { g.globalAlpha = rng.range(0.3, 0.8); g.fillStyle = rng.pick(["#7f9a3c", "#a3b84a", "#5f7f36"]); const x = rng.range(0, 1024); g.beginPath(); g.ellipse(x, Math.pow(rng.next(), 2) * (70 + 60 * Math.sin(x / 60) ** 2), rng.range(6, 15), rng.range(6, 13), 0, 0, 7); g.fill(); }
  g.globalAlpha = 1;
});
const paintRings = (n: number) => () => paint(512, 512, (g) => {
  g.fillStyle = "#f6d59a"; g.fillRect(0, 0, 512, 512); g.translate(256, 256);
  for (let r = 236, i = 0; r > 8; r -= 17, i++) { g.strokeStyle = i % 2 ? "rgba(176,108,52,.5)" : "rgba(205,140,74,.42)"; g.lineWidth = i % 3 ? 4 : 7; g.beginPath(); for (let a = 0; a <= 64; a++) { const t = (a / 64) * Math.PI * 2, k = r * (1 + 0.025 * Math.sin(t * 3 + 1) + 0.014 * Math.sin(t * 7)); g.lineTo(Math.cos(t) * k, Math.sin(t) * k); } g.stroke(); }
  g.strokeStyle = METAL[n][1]; g.lineWidth = 34; g.beginPath(); g.arc(0, 0, 240, 0, 7); g.stroke(); g.strokeStyle = METAL[n][0]; g.lineWidth = 20; g.stroke();
});
/** An oak's cut trunk, wide enough to dance on, its foot lost in the leaves. */
function Stump({ n }: { n: number }) {
  const bark = usePaint(paintBark(n * 7 + 3), [n]), rings = usePaint(paintRings(n), [n]);
  const trunk = useMemo(() => {
    const pts = Array.from({ length: 26 }, (_, i) => { const t = i / 25; return new Vector2(0.99 + 0.07 * Math.sin(t * 9 + n) + Math.pow(1 - t, 3) * 0.75 + (t > 0.93 ? 0.07 : 0), -3.4 + t * 3.44); });
    const g = new LatheGeometry(pts, 56), p = g.attributes.position as BufferAttribute;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + (0.03 + Math.max(0, -y - 1.4) * 0.09) * Math.sin(a * 6 + n) + 0.02 * Math.sin(a * 13 + n * 3); p.setXYZ(i, x * k, y, z * k); }
    return g;
  }, [n]);
  useEffect(() => () => trunk.dispose(), [trunk]);
  return (
    <>
      <mesh geometry={trunk} rotation-y={-0.62}><meshBasicMaterial map={bark} toneMapped={false} side={DoubleSide} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.05}><circleGeometry args={[1.08, 56]} /><meshBasicMaterial map={rings} toneMapped={false} /></mesh>
      {[[-0.98, -0.62, 0.62, 1], [0.86, -1, 0.72, 0.8], [1.03, -0.78, 0.4, 0.6]].map(([x, y, z, k], i) => <Toadstool key={i} at={[n === 1 ? -x : x, y - n * 0.12, z]} size={k} />)}
    </>
  );
}
const Toadstool = ({ at, size }: { at: V; size: number }) => (
  <group position={at} scale={size * 0.95}>
    <mesh position-y={-0.09}><cylinderGeometry args={[0.05, 0.075, 0.24, 12]} /><meshBasicMaterial color="#ffe9c4" toneMapped={false} /></mesh>
    <mesh><sphereGeometry args={[0.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#ff8a3c" emissive="#ff6a1f" emissiveIntensity={0.55} toneMapped={false} /></mesh>
    {[[-0.08, 0.13, 0.12], [0.08, 0.1, 0.15], [0.01, 0.185, 0.05]].map((p, i) => <mesh key={i} position={p as V}><sphereGeometry args={[0.03, 8, 6]} /><meshBasicMaterial color="#fff3d6" toneMapped={false} /></mesh>)}
  </group>
);

/** One oak leaf, drawn round the origin, its tip up. */
function oakLeaf(g: CanvasRenderingContext2D, r: number, fill: string, vein: string) {
  const side = [[0.16, 0.8], [0.42, 0.62], [0.24, 0.42], [0.56, 0.2], [0.28, 0.02], [0.54, -0.24], [0.24, -0.42], [0.34, -0.66], [0.12, -0.78]];
  g.fillStyle = fill; g.beginPath(); g.moveTo(0, -r);
  const all = [...side.slice().reverse().map(([x, y]) => [x, y]), [0, 0.92], ...side.map(([x, y]) => [-x, y])];
  all.forEach(([x, y], i) => { const [nx, ny] = all[i + 1] ?? [0, -1]; g.quadraticCurveTo(x * r, y * r, ((x + nx) / 2) * r, ((y + ny) / 2) * r); });
  g.closePath(); g.fill();
  g.strokeStyle = vein; g.lineWidth = r * 0.07; g.lineCap = "round"; g.beginPath(); g.moveTo(0, -r * 0.75); g.lineTo(0, r * 1.2); for (const y of [-0.35, 0, 0.35]) for (const k of [-1, 1]) { g.moveTo(0, y * r); g.lineTo(k * r * 0.3, (y - 0.17) * r); } g.stroke();
}
const FALL = ["#ffc53d", "#ff9a2e", "#f2702a", "#d94f2b", "#ffdc6b"];
const paintWood = () => paint(2048, 2048, (g) => {
  const rng = createRng(31), f = g.createLinearGradient(0, 0, 0, 2048);
  [[0, "#7a3320"], [0.28, "#d9682b"], [0.48, "#ffb347"], [0.64, "#ffe08a"], [0.8, "#ffc863"], [1, "#e08a35"]].forEach(([k, c]) => f.addColorStop(k as number, c as string));
  g.fillStyle = f; g.fillRect(0, 0, 2048, 2048);
  const sun = g.createRadialGradient(1024, 850, 0, 1024, 850, 760); sun.addColorStop(0, "rgba(255,250,214,.95)"); sun.addColorStop(0.4, "rgba(255,232,150,.5)"); sun.addColorStop(1, "rgba(255,210,110,0)"); g.fillStyle = sun; g.fillRect(0, 0, 2048, 2048);
  // Four rows of oaks, each nearer and darker, leaving a way through to the light.
  const rows: [number, string, string[], number, number][] = [
    [1290, "#eab25c", ["#e9a448", "#f8c05a", "#ffd97c"], 120, 1], [1350, "#c9803c", ["#cf6f2c", "#ee9236", "#ffb950"], 210, 1.35],
    [1420, "#94512b", ["#a84725", "#d9682b", "#f59a3a"], 390, 1.8], [1520, "#5f3320", ["#7c3220", "#b04a24", "#e07a2e"], 600, 2.5],
  ];
  for (const [ground, bark, tones, way, size] of rows) {
    for (let x = -80; x < 2150; x += rng.range(120, 200) * Math.sqrt(size)) {
      if (Math.abs(x - 1024) < way) continue;
      const w = 22 * size * rng.range(0.8, 1.3), top = ground - 460 * size * rng.range(0.85, 1.1);
      g.fillStyle = bark; g.beginPath(); g.moveTo(x - w * 1.5, ground + 30); g.quadraticCurveTo(x - w * 0.5, ground - 80, x - w * 0.5, top); g.lineTo(x + w * 0.5, top); g.quadraticCurveTo(x + w * 0.5, ground - 80, x + w * 1.5, ground + 30); g.fill();
      for (const k of [-1, 1]) { g.lineWidth = w * 0.45; g.strokeStyle = bark; g.lineCap = "round"; g.beginPath(); g.moveTo(x, ground - 230 * size); g.quadraticCurveTo(x + k * 70 * size, ground - 290 * size, x + k * 110 * size, ground - 400 * size); g.stroke(); }
      cloud(g, rng, x - 70 * size, top + 80 * size, 300 * size, tones); cloud(g, rng, x + 60 * size, top + 30 * size, 330 * size, tones);
    }
    const h = g.createLinearGradient(0, ground - 60, 0, ground + 160); h.addColorStop(0, "rgba(255,214,120,0)"); h.addColorStop(1, "rgba(255,205,110,.5)"); g.fillStyle = h; g.fillRect(0, ground - 60, 2048, 900);
  }
});
/** Drifts of fallen leaves. */
const paintDrift = (seed: number, tones: string[], size: number) => () => paint(2048, 512, (g) => {
  const rng = createRng(seed); g.fillStyle = tones[0]; g.beginPath(); g.moveTo(0, 512); for (let x = 0; x <= 2048; x += 16) g.lineTo(x, 190 + 55 * Math.sin(x / 210 + seed) + 24 * Math.sin(x / 83)); g.lineTo(2048, 512); g.fill();
  for (let i = 0; i < 1500; i++) { const x = rng.range(0, 2048), y = 185 + 55 * Math.sin(x / 210 + seed) + 24 * Math.sin(x / 83) + (i / 1500) * 330 + rng.range(-14, 14); g.save(); g.translate(x, y); g.rotate(rng.range(0, 6.28)); g.scale(1, rng.range(0.5, 1)); oakLeaf(g, size * rng.range(0.7, 1.25), rng.pick(tones), "rgba(90,35,12,.3)"); g.restore(); }
});
/** The oak we are standing under: leaves round the top and the sides of the picture. */
const paintBoughs = (seed: number, tones: string[], reach: number) => () => paint(1024, 1024, (g) => {
  const rng = createRng(seed); g.strokeStyle = "#43210f"; g.lineCap = "round";
  for (const k of [0, 1]) { g.lineWidth = 34; g.beginPath(); g.moveTo(k * 1024, 60); g.bezierCurveTo(k ? 860 : 164, 40, k ? 760 : 264, 120, k ? 620 : 404, 84); g.stroke(); }
  for (let i = 0; i < 620; i++) {
    const x = rng.range(-20, 1044), side = Math.abs(x - 512) / 512, low = 60 + reach * Math.pow(side, 2.1) + 28 * Math.sin(x / 47), y = Math.pow(rng.next(), 0.75) * low - 10;
    g.save(); g.translate(x, y); g.rotate(rng.range(2.3, 4)); oakLeaf(g, rng.range(24, 46), tones[Math.min(tones.length - 1, Math.floor((y / low) * tones.length + rng.range(-0.8, 0.8)) < 0 ? 0 : Math.floor(Math.max(0, (y / low) * tones.length + rng.range(-0.8, 0.8))))], "rgba(80,25,8,.35)"); g.restore();
  }
});
const paintLeaf = () => paint(128, 128, (g) => { g.translate(64, 62); oakLeaf(g, 50, "#ffffff", "rgba(150,70,20,.45)"); });

/** The golden acorn, hanging where the light comes from. */
function GoldenAcorn({ glow, at, size }: { glow: CanvasTexture; at: V; size: number }) {
  const rays = usePaint(paintRays), turn = useRef<Mesh>(null), nut = useRef<Group>(null);
  const [shell, cup, scales] = useMemo(() => {
    const line = (p: number[][]) => p.map(([x, y]) => new Vector2(x, y)), scale: V[] = [];
    for (let row = 0; row < 5; row++) { const a = 0.2 + row * 0.25, r = Math.cos(a) * 0.93, y = 0.26 + Math.sin(a) * 0.55, count = Math.round(20 * Math.cos(a)); for (let i = 0; i < count; i++) scale.push([((i + (row % 2) / 2) / count) * Math.PI * 2, r, y]); }
    return [new LatheGeometry(line([[0.001, -1.32], [0.05, -1.24], [0.16, -1.12], [0.4, -0.95], [0.62, -0.68], [0.76, -0.3], [0.8, 0.05], [0.78, 0.4]]), 48), new LatheGeometry(line([[0.7, 0.2], [0.9, 0.2], [0.96, 0.3], [0.9, 0.5], [0.7, 0.72], [0.4, 0.86], [0.001, 0.9]]), 48), scale] as const;
  }, []);
  useEffect(() => () => { shell.dispose(); cup.dispose(); }, [shell, cup]);
  useFrame(({ clock }) => { const t = clock.elapsedTime; turn.current!.rotation.z = t * 0.03; nut.current!.rotation.set(0, t * 0.35, Math.sin(t * 0.8) * 0.07); });
  return (
    <group position={at} scale={size}>
      <mesh ref={turn} position-z={-1}><planeGeometry args={[10, 10]} /><meshBasicMaterial map={rays} transparent opacity={0.5} depthWrite={false} blending={AdditiveBlending} toneMapped={false} /></mesh>
      <Glow map={glow} size={6} colour="#ffb545" power={0.8} />
      <group ref={nut} position-y={0.15}>
        <mesh geometry={shell}><meshStandardMaterial color="#ffce4a" emissive="#ff9d1f" emissiveIntensity={0.42} roughness={0.28} toneMapped={false} side={DoubleSide} /></mesh>
        <mesh geometry={cup}><meshStandardMaterial color="#9a5426" emissive="#7a3310" emissiveIntensity={0.4} roughness={0.7} toneMapped={false} side={DoubleSide} /></mesh>
        {scales.map(([a, r, y], i) => <mesh key={i} position={[Math.cos(a) * r, y, Math.sin(a) * r]} scale={[0.17, 0.13, 0.17]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color={i % 3 ? "#b86a31" : "#cf8340"} emissive="#7a3310" emissiveIntensity={0.35} roughness={0.7} toneMapped={false} /></mesh>)}
        <mesh position-y={1.02}><cylinderGeometry args={[0.07, 0.11, 0.42, 12]} /><meshBasicMaterial color="#5c2f16" toneMapped={false} /></mesh>
        <mesh position-y={2.4}><cylinderGeometry args={[0.035, 0.05, 2.6, 8]} /><meshBasicMaterial color="#5c2f16" toneMapped={false} /></mesh>
      </group>
    </group>
  );
}

/** Oak leaves coming down, turning over as they go. */
function Leaves({ count, wide }: { count: number; wide: number }) {
  const map = usePaint(paintLeaf), ref = useRef<InstancedMesh>(null), o = useMemo(() => new Object3D(), []);
  const seeds = useMemo(() => { const r = createRng(23); return Array.from({ length: count }, () => [r.range(-wide, wide), r.range(0, 9), r.range(-3.5, 2.4), r.range(0.28, 0.6), r.range(0, 6), r.range(0.13, 0.24)]); }, [count, wide]);
  useEffect(() => { const c = new Color(); seeds.forEach((_, i) => ref.current!.setColorAt(i, c.set(FALL[i % FALL.length]))); ref.current!.instanceColor!.needsUpdate = true; }, [seeds]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, m = ref.current!;
    seeds.forEach(([x, y, z, v, p, s], i) => { o.position.set(x + Math.sin(t * 0.9 + p) * 0.6, 5.6 - ((y + t * v) % 9), z); o.rotation.set(Math.sin(t * 1.3 + p) * 0.9, t * 0.8 + p, Math.sin(t * 0.9 + p) * 0.8 + p); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false} raycast={() => null}><planeGeometry args={[2, 2]} /><meshBasicMaterial map={map} alphaTest={0.4} toneMapped={false} side={DoubleSide} /></instancedMesh>;
}

// ── Coral Cove ──
const CORAL = ["#ff7f8a", "#ff9e6b", "#f06aa8", "#ffc56b", "#b98af0"];
function coralBranch(g: CanvasRenderingContext2D, rng: ReturnType<typeof createRng>, x: number, y: number, a: number, len: number, w: number) {
  const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len;
  g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
  if (w < 7) return;
  for (const k of rng.next() > 0.6 ? [-0.55, 0.05, 0.6] : [-0.42, 0.42]) coralBranch(g, rng, nx, ny, a + k + rng.range(-0.15, 0.15), len * rng.range(0.7, 0.9), w * 0.72);
}
const paintSea = () => paint(2048, 2048, (g) => {
  const rng = createRng(41), f = g.createLinearGradient(0, 0, 0, 2048);
  [[0, "#4fd6d2"], [0.3, "#22b3c4"], [0.58, "#1690ae"], [0.78, "#137595"], [1, "#0f5c7c"]].forEach(([k, c]) => f.addColorStop(k as number, c as string));
  g.fillStyle = f; g.fillRect(0, 0, 2048, 2048);
  const sun = g.createRadialGradient(1024, 700, 0, 1024, 700, 900); sun.addColorStop(0, "rgba(236,255,240,.9)"); sun.addColorStop(0.4, "rgba(160,250,232,.42)"); sun.addColorStop(1, "rgba(120,240,230,0)"); g.fillStyle = sun; g.fillRect(0, 0, 2048, 2048);
  // Reefs, each row nearer and brighter, with a way through to the light.
  ([[1330, "#2fa2b8", 130, 0.8], [1420, "#1f86a4", 260, 1.15], [1530, "#166c8e", 430, 1.6]] as [number, string, number, number][]).forEach(([ground, far, way, size], row) => {
    for (let x = -60; x < 2120; x += rng.range(70, 130) * size) {
      if (Math.abs(x - 1024) < way) continue;
      g.strokeStyle = g.fillStyle = "#" + new Color(far).lerp(new Color(rng.pick(CORAL)), 0.18 + row * 0.24).getHexString();
      if (rng.next() > 0.35) coralBranch(g, rng, x, ground + 60, -Math.PI / 2 + rng.range(-0.15, 0.15), 95 * size, 26 * size);
      else for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(x + rng.range(-55, 55) * size, ground - rng.range(0, 90) * size, rng.range(22, 42) * size, 0, 7); g.fill(); }
    }
    g.fillStyle = far; g.beginPath(); g.moveTo(0, 2048); for (let x = 0; x <= 2048; x += 16) g.lineTo(x, ground + 18 * Math.sin(x / 130 + row * 2)); g.lineTo(2048, 2048); g.fill();
  });
});
const paintSand = () => paint(2048, 512, (g) => {
  const rng = createRng(8), top = (x: number) => 200 + 40 * Math.sin(x / 260) + 16 * Math.sin(x / 90);
  g.fillStyle = "#e8c98d"; g.beginPath(); g.moveTo(0, 512); for (let x = 0; x <= 2048; x += 16) g.lineTo(x, top(x)); g.lineTo(2048, 512); g.fill(); g.save(); g.clip();
  for (let i = 0; i < 26; i++) { g.strokeStyle = i % 2 ? "rgba(255,240,196,.7)" : "rgba(196,142,86,.35)"; g.lineWidth = 7; g.beginPath(); for (let x = 0; x <= 2048; x += 16) g.lineTo(x, top(x) + 14 + i * 13 + 7 * Math.sin(x / 50 + i * 1.3)); g.stroke(); }
  const deep = g.createLinearGradient(0, 200, 0, 512); deep.addColorStop(0, "rgba(31,143,160,0)"); deep.addColorStop(1, "rgba(31,143,160,.95)"); g.fillStyle = deep; g.fillRect(0, 0, 2048, 512); g.restore();
  for (let x = 40; x < 2048; x += rng.range(110, 260)) { g.strokeStyle = rng.pick(CORAL); coralBranch(g, rng, x, top(x) + 20, -Math.PI / 2 + rng.range(-0.2, 0.2), rng.range(26, 46), rng.range(13, 20)); }
});
const paintBubble = () => paint(128, 128, (g) => {
  const f = g.createRadialGradient(64, 64, 30, 64, 64, 60); f.addColorStop(0, "rgba(255,255,255,.05)"); f.addColorStop(0.8, "rgba(220,255,250,.35)"); f.addColorStop(0.93, "rgba(255,255,255,.95)"); f.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = f; g.fillRect(0, 0, 128, 128);
  g.fillStyle = "#fff"; g.beginPath(); g.ellipse(44, 42, 12, 7, -0.7, 0, 7); g.fill();
});
const paintFish = () => paint(128, 64, (g) => {
  g.fillStyle = "#fff"; g.beginPath(); g.ellipse(74, 32, 40, 21, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(42, 32); g.quadraticCurveTo(10, 4, 8, 12); g.quadraticCurveTo(22, 32, 8, 52); g.quadraticCurveTo(10, 60, 42, 32); g.fill();
  g.fillStyle = "rgba(255,120,90,.55)"; g.fillRect(64, 12, 11, 40); g.fillStyle = "#0a3247"; g.beginPath(); g.arc(98, 27, 4.5, 0, 7); g.fill();
});

/** A coral that grows from a point: short, round branches. */
function Coral({ at, size, colour, seed }: { at: V; size: number; colour: string; seed: number }) {
  const arms = useMemo(() => { const r = createRng(seed); return Array.from({ length: 7 }, (_, i) => ({ a: (i - 3) * 0.27 + r.range(-0.08, 0.08), h: r.range(0.34, 0.6) * (1.2 - Math.abs(i - 3) * 0.12), z: r.range(-0.1, 0.12) })); }, [seed]);
  return <group position={at} scale={size}>{arms.map(({ a, h, z }, i) => <group key={i} rotation={[z * 2, 0, a]}><mesh position-y={h / 2}><capsuleGeometry args={[0.05, h, 4, 10]} /><meshStandardMaterial color={colour} emissive={colour} emissiveIntensity={0.38} toneMapped={false} /></mesh><mesh position={[0.07, h * 0.75, 0]} rotation-z={-0.8}><capsuleGeometry args={[0.036, 0.14, 4, 8]} /><meshStandardMaterial color={colour} emissive={colour} emissiveIntensity={0.5} toneMapped={false} /></mesh></group>)}</group>;
}
/** A stack of worn rock with sand on top. */
function Reef({ n }: { n: number }) {
  const stone = useMemo(() => {
    const pts = Array.from({ length: 30 }, (_, i) => { const t = i / 29; return new Vector2(0.9 + 0.15 * Math.abs(Math.sin(t * 9.5 + n * 1.3)) + Math.pow(1 - t, 2) * 0.5, -3.4 + t * 3.38); });
    const g = new LatheGeometry(pts, 40), p = g.attributes.position as BufferAttribute, colour = new Float32Array(p.count * 3), c = new Color(), low = new Color("#1b6f8c"), high = new Color("#ffb09f"), lit = new Color("#ffe0c4"), dark = new Color("#c0608c");
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.05 * Math.sin(a * 4 + n + y * 2) + 0.03 * Math.sin(a * 9 + y * 6); p.setXYZ(i, x * k, y, z * k);
      const groove = Math.abs(Math.sin(((y + 3.4) / 3.38) * 9.5 + n * 1.3));
      c.copy(low).lerp(high, MathUtils.clamp(1 + y / 2.6, 0, 1)).lerp(dark, (1 - groove) * 0.5).lerp(lit, Math.max(0, -Math.cos(a)) * 0.45).lerp(dark, Math.max(0, Math.cos(a)) * 0.4); colour.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new BufferAttribute(colour, 3)); return g;
  }, [n]);
  useEffect(() => () => stone.dispose(), [stone]);
  const side = n === 1 ? -1 : 1;
  return (
    <>
      <mesh geometry={stone} position-y={-0.07}><meshBasicMaterial vertexColors toneMapped={false} side={DoubleSide} /></mesh>
      <mesh position-y={-0.02}><cylinderGeometry args={[1.08, 1.12, 0.13, 48]} /><meshBasicMaterial color={METAL[n][1]} toneMapped={false} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.047}><circleGeometry args={[1.08, 48]} /><meshBasicMaterial color={METAL[n][0]} toneMapped={false} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.05}><circleGeometry args={[0.97, 48]} /><meshBasicMaterial color="#ffeec2" toneMapped={false} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0.08, 0.053, -0.04]}><ringGeometry args={[0.5, 0.56, 48]} /><meshBasicMaterial color="#f2d79a" toneMapped={false} /></mesh>
      <Coral at={[side * 0.98, -0.72, 0.55]} size={0.85} colour={CORAL[n]} seed={n + 2} />
      <Coral at={[-side * 0.96, -1.25, 0.62]} size={0.7} colour={CORAL[n + 2]} seed={n + 7} />
    </>
  );
}

/** A golden scallop, open to us, with its pearl. */
function GoldenShell({ glow, at, size }: { glow: CanvasTexture; at: V; size: number }) {
  const rays = usePaint(paintRays), turn = useRef<Mesh>(null), all = useRef<Group>(null);
  const fan = useMemo(() => {
    const RIBS = 11, U = 154, W = 24, pos: number[] = [], col: number[] = [], idx: number[] = [], c = new Color(), dark = new Color("#e8873a"), light = new Color("#ffe27a"), pink = new Color("#ffb09a");
    for (let i = 0; i <= U; i++) for (let j = 0; j <= W; j++) {
      const u = i / U, v = j / W, a = (u - 0.5) * 2.75, rib = Math.abs(Math.sin(u * RIBS * Math.PI)), r = 2 * v * (0.9 + 0.1 * rib) * (1 - 0.08 * Math.abs(a));
      pos.push(Math.sin(a) * r, -0.95 + Math.cos(a) * r, 0.55 * Math.sin(v * 2.5) * Math.cos(a * 0.8) + rib * 0.13 * v);
      c.copy(dark).lerp(light, 0.15 + rib * 0.85).lerp(pink, Math.pow(Math.abs(Math.sin(v * 11)), 8) * 0.4 + (1 - v) * 0.3); col.push(c.r, c.g, c.b);
      if (i < U && j < W) { const k = i * (W + 1) + j; idx.push(k, k + W + 1, k + 1, k + 1, k + W + 1, k + W + 2); }
    }
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("color", new BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }, []);
  useEffect(() => () => fan.dispose(), [fan]);
  useFrame(({ clock }) => { const t = clock.elapsedTime; turn.current!.rotation.z = t * 0.03; all.current!.rotation.set(0, Math.sin(t * 0.5) * 0.3, Math.sin(t * 0.7) * 0.06); all.current!.position.y = Math.sin(t * 0.8) * 0.06; });
  return (
    <group position={at} scale={size}>
      <mesh ref={turn} position-z={-1}><planeGeometry args={[11, 11]} /><meshBasicMaterial map={rays} transparent opacity={0.45} depthWrite={false} blending={AdditiveBlending} toneMapped={false} /></mesh>
      <Glow map={glow} size={6.5} colour="#d8ffd9" power={0.6} />
      <group ref={all}>
        <mesh geometry={fan}><meshBasicMaterial vertexColors toneMapped={false} side={DoubleSide} /></mesh>
        <mesh position={[0, -0.98, 0.12]}><boxGeometry args={[0.95, 0.24, 0.16]} /><meshBasicMaterial color="#f4a04a" toneMapped={false} /></mesh>
        <mesh position={[0, -0.58, 0.72]}><sphereGeometry args={[0.36, 32, 24]} /><meshStandardMaterial color="#fff4f2" emissive="#ffb9d2" emissiveIntensity={0.25} roughness={0.15} toneMapped={false} /></mesh>
        <Glow map={glow} at={[0, -0.58, 1]} size={1.3} colour="#ffe6f2" power={0.22} />
      </group>
    </group>
  );
}

function Bubbles({ count, wide }: { count: number; wide: number }) {
  const map = usePaint(paintBubble), ref = useRef<InstancedMesh>(null), o = useMemo(() => new Object3D(), []);
  const seeds = useMemo(() => { const r = createRng(29); return Array.from({ length: count }, () => [r.range(-wide, wide), r.range(0, 9), r.range(-3, 2.3), r.range(0.3, 0.75), r.range(0, 6), r.range(0.04, 0.17)]); }, [count, wide]);
  useFrame(({ clock }) => { const t = clock.elapsedTime, m = ref.current!; seeds.forEach(([x, y, z, v, p, s], i) => { o.position.set(x + Math.sin(t * 1.4 + p) * 0.14, ((y + t * v) % 9) - 3.4, z); o.scale.set(s * (1 + 0.06 * Math.sin(t * 5 + p)), s, s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; });
  return <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false} raycast={() => null}><planeGeometry args={[2, 2]} /><meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false} /></instancedMesh>;
}
/** Two small shoals going opposite ways, far behind. */
function Fish({ wide }: { wide: number }) {
  const map = usePaint(paintFish), ref = useRef<InstancedMesh>(null), o = useMemo(() => new Object3D(), []), N = 14;
  const seeds = useMemo(() => { const r = createRng(3); return Array.from({ length: N }, (_, i) => [r.range(-1.6, 1.6), (i % 2 ? 0.7 : 2.3) + r.range(-0.5, 0.5), r.range(0, 6), r.range(0.13, 0.2)]); }, []);
  useEffect(() => { const c = new Color(); seeds.forEach((_, i) => ref.current!.setColorAt(i, c.set(i % 2 ? "#ffd06b" : "#ff9e8a"))); ref.current!.instanceColor!.needsUpdate = true; }, [seeds]);
  useFrame(({ clock }) => { const t = clock.elapsedTime, m = ref.current!, w = wide + 3; seeds.forEach(([x, y, p, s], i) => { const way = i % 2 ? 1 : -1; o.position.set(way * (((t * 0.42 + (i % 2) * w) % (2 * w)) - w) + x, y + Math.sin(t * 1.6 + p) * 0.09, -3.2); o.rotation.set(0, 0, Math.sin(t * 2 + p) * 0.08); o.scale.set(way * s, s * 0.5, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; });
  return <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false} raycast={() => null}><planeGeometry args={[2, 2]} /><meshBasicMaterial map={map} alphaTest={0.4} toneMapped={false} side={DoubleSide} /></instancedMesh>;
}

function Spotlit({ n, place, spot, glow, world }: { n: number; place: Place; spot?: Spot; glow: CanvasTexture; world: World }) {
  const all = useRef<Group>(null), hop = useRef<Group>(null), born = useRef<number | null>(null);
  const number = usePaint(paintNumber(n, INK[world]), [n, world]), beam = usePaint(paintBeam), words = usePaint(paintWords(spot?.name ?? "Free", spot?.score ?? "", spot?.you, INK[world]), [world, spot?.name, spot?.score, spot?.you]);
  // Everything on the front of the rock leans in, so that from here it looks centred.
  const lean = -place.at[0] * 0.12;
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, g = all.current!;
    born.current ??= t;
    // Up through the clouds: third, second, then first.
    const k = STILL ? 1 : MathUtils.clamp((t - born.current - (2 - n) * 0.45) / 1.15, 0, 1), up = 1 - Math.pow(1 - k, 3) * Math.cos(k * 5);
    g.position.set(place.at[0], place.at[1] - (1 - up) * 6 + (world === "star" ? Math.sin(t * 0.7 + n * 2) * 0.05 : 0), place.at[2]);
    if (hop.current) hop.current.position.y = 0.16 + Math.max(0, Math.sin(MathUtils.clamp((k - 0.62) / 0.38, 0, 1) * Math.PI)) * 0.5;
  });
  return (
    <group ref={all} scale={place.size}>
      {world === "star" ? <Isle n={n} /> : world === "cove" ? <Reef n={n} /> : <Stump n={n} />}
      <Glow map={glow} at={[0, 0.2, 0.5]} size={2.7} colour={METAL[n][0]} power={0.4} />
      {n === 0 && <mesh position={[0, 2.4, -0.5]}><planeGeometry args={[2.3, 4.8]} /><meshBasicMaterial map={beam} transparent opacity={world === "star" ? 0.55 : 0.36} depthWrite={false} blending={AdditiveBlending} toneMapped={false} /></mesh>}
      {!spot && <mesh position={[0, 0.95, -0.1]}><planeGeometry args={[1.3, 1.9]} /><meshBasicMaterial map={beam} color={METAL[n][0]} transparent opacity={0.6} depthWrite={false} blending={AdditiveBlending} toneMapped={false} /></mesh>}
      {spot && (
        <group ref={hop} position-y={0.16} rotation-y={-place.at[0] * 0.1}>
          <ArenaErrorBoundary fallback={null}><Suspense fallback={null}><FiniModel tokenId={spot.tokenId} mood="happy" compact clip={CLIPS[n]} timeScale={0.95 + n * 0.05} /></Suspense></ArenaErrorBoundary>
        </group>
      )}
      <mesh position={[lean, -0.42, 1.3]} renderOrder={5}><planeGeometry args={[0.92, 0.92]} /><meshBasicMaterial map={number} transparent depthWrite={false} depthTest={false} toneMapped={false} /></mesh>
      <mesh position={[lean, -1.2, 1.3]} renderOrder={5}><planeGeometry args={[1.78, 0.742]} /><meshBasicMaterial map={words} transparent depthWrite={false} depthTest={false} toneMapped={false} /></mesh>
    </group>
  );
}

/** The star that hangs there instead of a moon. */
function BigStar({ glow, at, size }: { glow: CanvasTexture; at: V; size: number }) {
  const rays = usePaint(paintRays), turn = useRef<Mesh>(null), star = useRef<Group>(null);
  const shape = useMemo(() => new ExtrudeGeometry(starShape(1), { depth: 0.16, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.14, bevelSegments: 6, curveSegments: 10 }), []);
  useEffect(() => () => shape.dispose(), [shape]);
  useFrame(({ clock }) => { const t = clock.elapsedTime; turn.current!.rotation.z = t * 0.04; star.current!.rotation.set(0, Math.sin(t * 0.5) * 0.28, Math.sin(t * 0.37) * 0.06); });
  return (
    <group position={at} scale={size}>
      <mesh ref={turn} position-z={-0.6}><planeGeometry args={[9.5, 9.5]} /><meshBasicMaterial map={rays} transparent opacity={0.5} depthWrite={false} blending={AdditiveBlending} toneMapped={false} /></mesh>
      <Glow map={glow} size={6} colour="#ffc27a" power={0.75} />
      <group ref={star}>
        <mesh geometry={shape}><meshStandardMaterial color="#ffd95f" emissive="#ffab2e" emissiveIntensity={0.42} roughness={0.35} toneMapped={false} /></mesh>
      </group>
    </group>
  );
}

/** Small lights that rise past everyone. */
function Lights({ glow, count, wide }: { glow: CanvasTexture; count: number; wide: number }) {
  const ref = useRef<InstancedMesh>(null), o = useMemo(() => new Object3D(), []);
  const seeds = useMemo(() => { const r = createRng(17); return Array.from({ length: count }, () => [r.range(-wide, wide), r.range(0, 8), r.range(-2.5, 2.2), r.range(0.16, 0.45), r.range(0, 6), r.range(0.05, 0.17)]); }, [count, wide]);
  useEffect(() => { const c = new Color(); seeds.forEach((_, i) => ref.current!.setColorAt(i, c.set(["#ffe9a0", "#ffb6e1", "#b9e6ff"][i % 3]))); ref.current!.instanceColor!.needsUpdate = true; }, [seeds]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, m = ref.current!;
    seeds.forEach(([x, y, z, v, p, s], i) => { o.position.set(x + Math.sin(t * 0.5 + p) * 0.35, ((y + t * v) % 8) - 3, z); o.scale.setScalar(s * (0.65 + 0.35 * Math.sin(t * 2.2 + p))); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false} raycast={() => null}><planeGeometry args={[2, 2]} /><meshBasicMaterial map={glow} transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} side={DoubleSide} /></instancedMesh>;
}

/** Every few seconds one falls. */
function Falling({ glow }: { glow: CanvasTexture }) {
  const ref = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, k = (t % 6.5) / 0.9, m = ref.current!, n = Math.floor(t / 6.5);
    m.visible = k < 1; if (k >= 1) return;
    m.position.set(-3 + ((n * 2.7) % 4) + k * 4.6, 5.4 - k * 2.1, -7); (m.material as MeshBasicMaterial).opacity = Math.sin(k * Math.PI);
  });
  return <mesh ref={ref} rotation-z={-0.43}><planeGeometry args={[2.4, 0.09]} /><meshBasicMaterial map={glow} transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} /></mesh>;
}

function Bank({ make, at, size, speed }: { make: () => CanvasTexture; at: V; size: [number, number]; speed: number }) {
  const map = usePaint(make), ref = useRef<Mesh>(null);
  useFrame(({ clock }) => { ref.current!.position.x = at[0] + Math.sin(clock.elapsedTime * speed) * 0.9; });
  return <mesh ref={ref} position={at}><planeGeometry args={size} /><meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false} /></mesh>;
}

function Framing({ narrow }: { narrow: boolean }) {
  const { camera, size } = useThree();
  useEffect(() => {
    const c = camera as PerspectiveCamera, high = Math.max(narrow ? 7.2 : 6.7, (narrow ? 4.35 : 8.6) / (size.width / size.height));
    c.position.set(0, 1.15, 9); c.lookAt(0, 0.95, 0);
    c.fov = (2 * Math.atan(high / 18) * 180) / Math.PI;
    c.updateProjectionMatrix();
  }, [camera, size, narrow]);
  return null;
}

export default function LeagueWorld3D({ world, spots, board, narrow }: { world: World; spots: Spot[]; /** A new board brings the islands up again. */ board: string; narrow: boolean }) {
  const box = useRef<HTMLDivElement>(null), [seen, setSeen] = useState(true);
  // Rests while you are down in the list.
  useEffect(() => { const o = new IntersectionObserver(([e]) => setSeen(e.isIntersecting)); o.observe(box.current!); return () => o.disconnect(); }, []);
  return (
    <div ref={box} style={{ position: "absolute", inset: 0 }}><ArenaErrorBoundary fallback={null} resetKey={board}>
      <Canvas frameloop={seen ? "always" : "never"} dpr={[1, 2]} camera={{ fov: 40, position: [0, 1.15, 9] }} style={{ position: "absolute", inset: 0 }}>
        <Framing narrow={narrow} />
        <Scene world={world} spots={spots} board={board} narrow={narrow} />
        <hemisphereLight args={LIGHT[world].sky} />
        <directionalLight position={[2.5, 5, 6]} intensity={1.8} color="#ffeccf" />
        <directionalLight position={[-3, 3.5, -4]} intensity={1.7} color={LIGHT[world].rim} />
      </Canvas>
    </ArenaErrorBoundary></div>
  );
}

function Scene({ world, spots, board, narrow }: { world: World; spots: Spot[]; board: string; narrow: boolean }) {
  const glow = usePaint(paintGlow);
  return (
    <>
      {world === "star" ? <StarSky glow={glow} narrow={narrow} /> : world === "cove" ? <Lagoon glow={glow} narrow={narrow} /> : <AcornWood glow={glow} narrow={narrow} />}
      {PLACES[narrow ? "narrow" : "wide"].map((p, i) => <Spotlit key={board + i} world={world} n={i} place={p} spot={spots[i]} glow={glow} />)}
      <Lights glow={glow} count={narrow ? 46 : 80} wide={narrow ? 3 : 6} />
    </>
  );
}
function StarSky({ glow, narrow }: { glow: CanvasTexture; narrow: boolean }) {
  const sky = usePaint(paintSky);
  return (
    <>
      <color attach="background" args={["#1c1560"]} />
      <mesh position={[0, 1.6, -16]}><planeGeometry args={[narrow ? 34 : 56, 25]} /><meshBasicMaterial map={sky} toneMapped={false} /></mesh>
      <BigStar glow={glow} at={[0, narrow ? 4.35 : 3.2, -4]} size={narrow ? 1.45 : 1.3} />
      <Falling glow={glow} />
      <Bank make={paintBank(4, ["#b06cc6", "#ef9cc6", "#ffd3cc"])} at={[0, -2.1, -4]} size={[narrow ? 20 : 34, 5]} speed={0.07} />
      <Bank make={paintBank(9, ["#7b4bb8", "#8d5ccb", "#a274dc"])} at={[0, -3.05, 2.1]} size={[narrow ? 13 : 24, 3.2]} speed={-0.09} />
    </>
  );
}
function AcornWood({ glow, narrow }: { glow: CanvasTexture; narrow: boolean }) {
  const wood = usePaint(paintWood);
  return (
    <>
      <color attach="background" args={["#7a3320"]} />
      <mesh position={[0, 1.6, -16]}><planeGeometry args={[narrow ? 26 : 50, 25]} /><meshBasicMaterial map={wood} toneMapped={false} /></mesh>
      <GoldenAcorn glow={glow} at={[0, narrow ? 4.05 : 3.35, -4]} size={narrow ? 1.12 : 1.1} />
      <Bank make={paintBoughs(5, ["#6e2a17", "#a33d1f", "#d9602a", "#f5943a"], 330)} at={[0, narrow ? 2.75 : 2.4, -3]} size={narrow ? [7.9, 6.6] : [26, 7.4]} speed={0.12} />
      <Bank make={paintBoughs(14, ["#54200f", "#8a3219", "#c4501f"], 250)} at={[0, narrow ? 2.45 : 2.05, 1.2]} size={narrow ? [6.8, 4.4] : [20, 4.6]} speed={-0.1} />
      <Bank make={paintDrift(2, ["#c4652a", "#e88a34", "#f7ae45", "#d9752e"], 22)} at={[0, -2.5, -2.6]} size={[narrow ? 14 : 26, 4]} speed={0} />
      <Bank make={paintDrift(6, ["#a5502a", "#b85c2b", "#cf702f", "#96441f"], 30)} at={[0, -3.05, 2.2]} size={[narrow ? 9 : 20, 2.5]} speed={0} />
      <Leaves count={narrow ? 34 : 70} wide={narrow ? 3 : 7} />
    </>
  );
}
function Lagoon({ glow, narrow }: { glow: CanvasTexture; narrow: boolean }) {
  const sea = usePaint(paintSea);
  return (
    <>
      <color attach="background" args={["#22b3c4"]} />
      <mesh position={[0, 1.6, -16]}><planeGeometry args={[narrow ? 26 : 50, 25]} /><meshBasicMaterial map={sea} toneMapped={false} /></mesh>
      <GoldenShell glow={glow} at={[0, narrow ? 4.1 : 3.1, -4]} size={narrow ? 1.05 : 0.95} />
      <Fish wide={narrow ? 3 : 7} />
      <Bank make={paintSand} at={[0, -2.7, -2.4]} size={[narrow ? 13 : 26, 4]} speed={0} />
      <Bubbles count={narrow ? 36 : 70} wide={narrow ? 3 : 7} />
    </>
  );
}
