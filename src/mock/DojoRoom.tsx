/** The dojo-like room, painted flat like the meadow. `open`: the paper doors are slid back and the front page's meadow is outside. */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, Color, type Group, RepeatWrapping, Shape } from "three";
import { canvasTex, paintScroll, paintShoji, paintTatami, Petals } from "../components/three/DojoHall";
import { Food } from "../components/three/OfferingShrine";
import { PaintedMeadow } from "../components/three/PaintedMeadow";
import { createRng } from "../game/rng";
import type { DayPhase } from "../lib/daylight";
import { Flat, Glow, mix, paint, TINT } from "./HomeTree";

type V = [number, number, number];
const BACK = -3.6, TOP = 5.1, RAIL = 3.55;
const INSIDE: Record<DayPhase, string> = { day: "#ffffff", dusk: "#ffdcbc", night: "#a59bc9" };
const WOOD = "#8a5a3f", DEEP = "#5f3b2d", LIGHT = "#b27c55";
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

/** A short curtain with the team's name on it, hung from the beam. */
function Noren({ text, colour, tint, x }: { text: string; colour: string; tint: string; x: number }) {
  const map = useMemo(() => canvasTex(1024, 420, (g) => {
    g.fillStyle = colour; g.fillRect(0, 0, 1024, 420); const rng = createRng(5);
    for (let i = 0; i < 90; i++) { g.globalAlpha = 0.1; g.fillStyle = i % 2 ? "#fff" : "#1b1030"; g.fillRect(rng.range(0, 1024), 0, rng.range(4, 26), 420); }
    g.globalAlpha = 1; g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; let s = 250; do g.font = `700 ${s}px "Familjen Grotesk"`; while (g.measureText(text).width > 880 && (s -= 8)); g.fillText(text, 512, 218);
  }), [text, colour]);
  const flaps = useRef<Group>(null), maps = useMemo(() => [0, 1].map((i) => { const t = map.clone() as CanvasTexture; t.repeat.set(0.5, 1); t.offset.set(i / 2, 0); t.needsUpdate = true; return t; }), [map]);
  useFrame(({ clock }) => flaps.current!.children.forEach((f, i) => { f.rotation.x = Math.sin(clock.elapsedTime * 0.9 + i * 0.7) * 0.05; }));
  return <group position={[x, RAIL - 0.02, BACK + 0.36]}><mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.035, 0.035, 2.1, 10]} /><Flat c="#d9a86e" tint={tint} /></mesh>
    <group ref={flaps}>{maps.map((m, i) => <group key={i} position-x={(i - 0.5) * 0.95}><mesh position-y={-0.4}><planeGeometry args={[0.94, 0.78]} /><meshBasicMaterial map={m} color={tint} toneMapped={false} /></mesh></group>)}</group></group>;
}
function Lamp({ at, lit, tint, n }: { at: V; lit: number; tint: string; n: number }) {
  const g = useRef<Group>(null); useFrame(({ clock }) => { g.current!.rotation.z = Math.sin(clock.elapsedTime * 0.8 + n) * 0.04; });
  return <group ref={g} position={at}><mesh position-y={-0.45}><cylinderGeometry args={[0.012, 0.012, 0.9, 6]} /><Flat c={DEEP} tint={tint} /></mesh>
    <group position-y={-1.25}><mesh scale={[1, 1.2, 1]}><sphereGeometry args={[0.32, 28, 20]} /><meshBasicMaterial color={mix("#fbe3b4", "#ffd27a", lit)} toneMapped={false} /></mesh>
      {[-0.24, -0.12, 0, 0.12, 0.24].map((y) => <mesh key={y} position-y={y} rotation-x={Math.PI / 2}><torusGeometry args={[Math.sqrt(0.1024 - (y / 1.2) ** 2) + 0.002, 0.008, 6, 40]} /><meshBasicMaterial color="#d69a4e" toneMapped={false} /></mesh>)}
      {[0.38, -0.38].map((y) => <mesh key={y} position-y={y}><cylinderGeometry args={[0.15, 0.15, 0.07, 20]} /><Flat c={DEEP} tint={tint} /></mesh>)}<Glow at={[0, 0, 0.35]} size={2.6} power={0.2 + lit * 0.45} /></group></group>;
}
function Cushion({ at, colour, tint }: { at: V; colour: string; tint: string }) {
  const s = useMemo(() => { const s = new Shape(), w = 0.62, r = 0.2; s.moveTo(-w + r, -w); s.lineTo(w - r, -w); s.quadraticCurveTo(w, -w, w, -w + r); s.lineTo(w, w - r); s.quadraticCurveTo(w, w, w - r, w); s.lineTo(-w + r, w); s.quadraticCurveTo(-w, w, -w, w - r); s.lineTo(-w, -w + r); s.quadraticCurveTo(-w, -w, -w + r, -w); return s; }, []);
  return <group position={at}><mesh rotation-x={-Math.PI / 2} position-y={0.004} scale={1.12}><shapeGeometry args={[s]} /><meshBasicMaterial color="#4a3a20" transparent opacity={0.25} depthWrite={false} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position-y={0.02}><extrudeGeometry args={[s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.03, bevelSegments: 5 }]} /><Flat c={mix(colour, "#3c2348", 0.22)} tint={tint} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position-y={0.083}><shapeGeometry args={[s]} /><Flat c={colour} tint={tint} /></mesh></group>;
}
const Table = ({ at, tint }: { at: V; tint: string }) => <group position={at}>
  <mesh rotation-x={-Math.PI / 2} position={[0, 0.006, 0]} scale={[1, 0.45, 1]}><circleGeometry args={[0.78, 32]} /><meshBasicMaterial color="#4a3a20" transparent opacity={0.28} depthWrite={false} /></mesh>
  <Box at={[0, 0.24, 0]} size={[1.24, 0.06, 0.5]} c="#c8372d" tint={tint} /><Box at={[0, 0.2, 0.235]} size={[1.24, 0.05, 0.04]} c="#8f2420" tint={tint} />
  {[-0.52, 0.52].map((x) => <Box key={x} at={[x, 0.1, 0]} size={[0.07, 0.2, 0.42]} c="#7a1d1b" tint={tint} />)}
  <group position={[-0.34, 0.27, 0]}><Food kind="berry" size={0.34} /></group><group position={[0, 0.27, 0.02]}><Food kind="honey" size={0.34} /></group><group position={[0.34, 0.27, 0]}><Food kind="acorn" size={0.34} /></group></group>;

/** The team's name on a board under the big beam. */
function Plank({ text, tint }: { text: string; tint: string }) {
  const map = useMemo(() => canvasTex(1200, 340, (g) => {
    const rng = createRng(4); g.beginPath(); g.roundRect(8, 14, 1184, 312, 26); g.fillStyle = "#5f3b2d"; g.fill(); g.beginPath(); g.roundRect(30, 36, 1140, 268, 16); g.fillStyle = "#e9c893"; g.fill(); g.save(); g.clip();
    for (let i = 0; i < 46; i++) { g.globalAlpha = 0.35; g.strokeStyle = rng.pick(["#d3a66c", "#f4dcae", "#c9975f"]); g.lineWidth = rng.range(3, 12); const y = rng.range(10, 330); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(400, y + rng.range(-12, 12), 800, y + rng.range(-12, 12), 1200, y); g.stroke(); }
    g.restore(); g.fillStyle = "#3d2438"; g.textAlign = "center"; g.textBaseline = "middle"; let s = 196; do g.font = `700 ${s}px "Familjen Grotesk"`; while (g.measureText(text).width > 1040 && (s -= 6)); g.fillText(text, 600, 178);
  }), [text]);
  return <mesh position={[0, 4.33, BACK + 0.12]}><planeGeometry args={[2.5, 0.71]} /><meshBasicMaterial map={map} color={tint} transparent toneMapped={false} /></mesh>;
}
/** What waits through each doorway: a ring on the grass, and a finish line. */
function Outside({ phase, best }: { phase: DayPhase; best: string }) {
  const t = TINT[phase], check = useMemo(() => canvasTex(512, 128, (g) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? "#fff" : "#241a2e"; g.fillRect(x * 32, y * 32, 32, 32); } }), []);
  const flags = ["#ff725a", "#ffd95f", "#57c7a4", paint(best)];
  return <group position={[0, -0.34, 0]}>
    <group position={[-2.75, 0, -11.2]}>
      <mesh position-y={0.16}><cylinderGeometry args={[2.1, 2.25, 0.32, 48]} /><Flat c="#c98f56" tint={t} /></mesh><mesh position-y={0.325} rotation-x={-Math.PI / 2}><circleGeometry args={[2.1, 48]} /><Flat c="#f1dcae" tint={t} /></mesh><mesh position-y={0.33} rotation-x={-Math.PI / 2}><ringGeometry args={[1.5, 1.62, 48]} /><Flat c="#d9502f" tint={t} /></mesh>
      {[-2, -0.7, 0.7, 2].map((x, i) => <group key={x} position={[x, 0.2, -1.7 + Math.abs(x) * 0.35]}><mesh position-y={1.2}><cylinderGeometry args={[0.04, 0.04, 2.4, 8]} /><Flat c="#8a5a3f" tint={t} /></mesh><mesh position={[0.26, 1.95, 0]}><planeGeometry args={[0.48, 0.8]} /><Flat c={flags[i]} tint={t} side /></mesh></group>)}
    </group>
    <group position={[2.75, 0, -11.2]}>
      <mesh position={[-0.1, 0.03, 1.5]} rotation-x={-Math.PI / 2}><planeGeometry args={[2.7, 11]} /><Flat c="#6d6580" tint={t} /></mesh>
      {[-1, 1].map((k) => <group key={k}>{Array.from({ length: 16 }, (_, i) => <Box key={i} at={[-0.1 + k * 1.4, 0.06, -3.6 + i * 0.68]} size={[0.2, 0.12, 0.68]} c={i % 2 ? "#ffffff" : "#ff5a45"} tint={t} />)}<mesh position={[-0.1 + k * 1.65, 1.3, -1]}><cylinderGeometry args={[0.09, 0.09, 2.6, 10]} /><Flat c="#fff" tint={t} /></mesh></group>)}
      <mesh position={[-0.1, 2.45, -0.98]}><planeGeometry args={[3.5, 0.72]} /><meshBasicMaterial map={check} color={t} toneMapped={false} /></mesh>
      <mesh position={[-0.1, 0.045, -1]} rotation-x={-Math.PI / 2}><planeGeometry args={[2.7, 0.65]} /><meshBasicMaterial map={check} color={t} toneMapped={false} /></mesh>
    </group></group>;
}

export function DojoRoom({ phase, open, colours, best, name, spots, table, gone = false }: { gone?: boolean; phase: DayPhase; open: boolean; colours: string[]; best: string; name: string; spots: V[]; table: V }) {
  const t = INSIDE[phase], lit = phase === "day" ? 0 : phase === "dusk" ? 0.6 : 1, paper = phase === "night" ? "#6f7fc0" : phase === "dusk" ? "#ffcfa8" : "#ffffff";
  const [tatami, shoji, scroll, boards, wall] = useMemo(() => { const w = paintWall(); w.wrapS = w.wrapT = RepeatWrapping; return [paintTatami(), paintShoji(), paintScroll(), paintBoards(), w]; }, []);
  const Door = ({ x, z = 0, w = 1.75 }: { x: number; z?: number; w?: number }) => <group position={[x, RAIL / 2, BACK + z]}><mesh><planeGeometry args={[w, RAIL]} /><meshBasicMaterial map={shoji} color={paper} toneMapped={false} /></mesh>
    {[-w / 2, w / 2].map((k) => <Box key={k} at={[k, 0, 0.02]} size={[0.09, RAIL, 0.06]} c={WOOD} tint={t} />)}<Box at={[0, -RAIL / 2 + 0.24, 0.02]} size={[w, 0.48, 0.05]} c={LIGHT} tint={t} /></group>;
  return (
    <group>
      <group position={[0, -0.34, -11.2]}><PaintedMeadow phase={phase} light /></group>
      {/* floor, and a step of bare boards at the garden side */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0.9]}><planeGeometry args={[16, 9]} /><meshBasicMaterial map={tatami} color={new Color(mix(t, "#fff6e0", 0.15)).multiplyScalar(phase === "night" ? 1 : 1.22)} toneMapped={false} /></mesh>
      <Box at={[0, -0.02, BACK - 0.35]} size={[16, 0.12, 1.1]} c={LIGHT} tint={t} /><Box at={[0, -0.18, BACK - 0.92]} size={[16, 0.34, 0.06]} c={DEEP} tint={t} />
      <mesh rotation-x={-Math.PI / 2} position-y={0.012} receiveShadow><planeGeometry args={[14, 8]} /><shadowMaterial color="#4a3a20" opacity={0.34} depthWrite={false} /></mesh>
      <directionalLight castShadow intensity={0.001} position={[-5, 9, 4.6]} shadow-mapSize={[1024, 1024]} shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={7} shadow-camera-bottom={-7} shadow-camera-far={24} shadow-radius={3} />
      {/* doors */}
      {open ? <>{[-1, 1].map((k) => <group key={k}><Door x={k * 3.1} /><Door x={k * 3.55} z={-0.09} /><Door x={k * 5.4} /></group>)}</>
        : <>{[-1, 1].map((k) => <group key={k}><Door x={k * 1.95} w={1.7} /><Door x={k * 3.7} /><Door x={k * 5.5} /></group>)}
          <mesh position={[0, RAIL / 2, BACK - 0.3]}><planeGeometry args={[2.2, RAIL]} /><meshBasicMaterial map={wall} color={t} toneMapped={false} /></mesh><Box at={[0, 0.12, BACK]} size={[2.2, 0.24, 0.6]} c={WOOD} tint={t} />
          <mesh position={[0, 1.75, BACK - 0.27]}><planeGeometry args={[0.78, 1.95]} /><meshBasicMaterial map={scroll} color={t} toneMapped={false} /></mesh></>}
      {/* over the doors: a rail, a lattice, the big beam */}
      <Box at={[0, RAIL + 0.08, BACK + 0.06]} size={[16, 0.2, 0.26]} c={WOOD} tint={t} /><mesh position={[0, (RAIL + TOP) / 2 + 0.05, BACK]}><planeGeometry args={[16, TOP - RAIL]} /><meshBasicMaterial map={wall} color={mix(t, "#c49a70", 0.25)} toneMapped={false} /></mesh>
      {[-4.4, 4.4].map((x) => <group key={x} position={[x, 4.32, BACK + 0.03]}><Box at={[0, 0, 0]} size={[2.5, 0.62, 0.03]} c={mix("#ffe9bd", "#ffc970", lit * 0.7)} tint={phase === "night" ? "#ffe2b0" : t} />{Array.from({ length: 13 }, (_, i) => <Box key={i} at={[-1.2 + i * 0.2, 0, 0.03]} size={[0.035, 0.62, 0.04]} c={WOOD} tint={t} />)}{[-0.32, 0, 0.32].map((y) => <Box key={y} at={[0, y, 0.035]} size={[2.56, 0.05, 0.05]} c={DEEP} tint={t} />)}</group>)}
      <Box at={[0, TOP - 0.1, BACK + 0.2]} size={[16, 0.34, 0.4]} c={DEEP} tint={t} />
      {[-2.35, 2.35, 6.6, -6.6].map((x) => <group key={x}><Box at={[x, TOP / 2, BACK + 0.12]} size={[0.24, TOP, 0.24]} c={WOOD} tint={t} /><Box at={[x - 0.13, TOP / 2, BACK + 0.13]} size={[0.03, TOP, 0.24]} c={LIGHT} tint={t} /></group>)}
      {/* ceiling */}
      <mesh rotation-x={Math.PI / 2} position={[0, TOP, 0.9]}><planeGeometry args={[16, 9.4]} /><meshBasicMaterial map={boards} color={mix(t, "#d9b394", 0.35)} toneMapped={false} /></mesh>
      {[-1.9, -0.1, 1.7, 3.5].map((z) => <Box key={z} at={[0, TOP - 0.12, z]} size={[16, 0.24, 0.24]} c={DEEP} tint={t} />)}
      {[-1, 1].map((k) => <mesh key={k} position={[k * 7.2, TOP / 2, 0.6]} rotation-y={-k * Math.PI / 2}><planeGeometry args={[9, TOP]} /><meshBasicMaterial map={wall} color={mix(t, "#c49a70", 0.2)} toneMapped={false} /></mesh>)}
      <Noren x={-1.17} text="Battle" colour="#2c3b86" tint={mix(t, "#ffffff", 0.3)} /><Noren x={1.17} text="Race" colour="#d9502f" tint={mix(t, "#ffffff", 0.3)} /><Plank text={name} tint={mix(t, "#ffffff", 0.3)} />
      <Box at={[0, RAIL / 2, BACK + 0.1]} size={[0.18, RAIL, 0.2]} c={WOOD} tint={t} />
      <Outside phase={phase} best={best} />
      <Lamp at={[-1.72, TOP - 0.2, -1.95]} lit={lit} tint={t} n={0} /><Lamp at={[1.72, TOP - 0.2, -1.95]} lit={lit} tint={t} n={2} /><Lamp at={[-4.6, TOP - 0.2, -1.95]} lit={lit} tint={t} n={3} /><Lamp at={[4.6, TOP - 0.2, -1.95]} lit={lit} tint={t} n={5} />
      {!gone && spots.map((s, i) => <Cushion key={i} at={[s[0], 0, s[1] + 0.02]} colour={paint(colours[i])} tint={t} />)}
      {!gone && <Table at={table} tint={mix(t, "#ffffff", 0.25)} />}
      <Petals count={26} />
      {lit > 0 && <color attach="background" args={[new Color("#1f2c6b")]} />}
    </group>
  );
}
