/** The leaderboard: three small islands above the clouds, under a star that hangs there like a moon.
 *  Whoever is first stands highest. Painted flat, like the meadow and My Guys, with nothing to download. */
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending, BufferAttribute, CanvasTexture, Color, DoubleSide, ExtrudeGeometry, LatheGeometry, MathUtils, Object3D, Shape, SRGBColorSpace, Vector2,
  type Group, type InstancedMesh, type Mesh, type MeshBasicMaterial, type PerspectiveCamera,
} from "three";
import { createRng } from "../../game/rng";
import { ArenaErrorBoundary } from "./ArenaErrorBoundary";
import { FiniModel } from "./FiniModel";

export type Spot = { key: string; tokenId: number; name: string; score: string; you?: boolean };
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
const paintNumber = (n: number) => () => paint(256, 256, (g) => {
  const f = g.createLinearGradient(0, 40, 0, 220); f.addColorStop(0, "#fffbe9"); f.addColorStop(0.5, METAL[n][0]); f.addColorStop(1, METAL[n][1]);
  g.font = '700 236px "Familjen Grotesk"'; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 30; g.strokeStyle = "#2a1a63"; g.strokeText(String(n + 1), 128, 140); g.fillStyle = f; g.fillText(String(n + 1), 128, 140);
});
const paintWords = (name: string, score: string, you?: boolean) => () => paint(768, 320, (g) => {
  g.textAlign = "center"; g.lineJoin = "round"; g.strokeStyle = "#2a1a63";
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

function Isle({ n, place, spot, glow }: { n: number; place: Place; spot?: Spot; glow: CanvasTexture }) {
  const all = useRef<Group>(null), hop = useRef<Group>(null), born = useRef<number | null>(null);
  const stone = useMemo(() => rock(n * 2.1 + 1), [n]), dais = useMemo(() => new ExtrudeGeometry(starShape(0.86), { depth: 0.07, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 8 }), []);
  const number = usePaint(paintNumber(n), [n]), beam = usePaint(paintBeam), words = usePaint(paintWords(spot?.name ?? "Free", spot?.score ?? "", spot?.you), [spot?.name, spot?.score, spot?.you]);
  // Everything on the front of the rock leans in, so that from here it looks centred.
  const lean = -place.at[0] * 0.12;
  useEffect(() => () => { stone.dispose(); dais.dispose(); }, [stone, dais]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, g = all.current!;
    born.current ??= t;
    // Up through the clouds: third, second, then first.
    const k = STILL ? 1 : MathUtils.clamp((t - born.current - (2 - n) * 0.45) / 1.15, 0, 1), up = 1 - Math.pow(1 - k, 3) * Math.cos(k * 5);
    g.position.set(place.at[0], place.at[1] - (1 - up) * 6 + Math.sin(t * 0.7 + n * 2) * 0.05, place.at[2]);
    if (hop.current) hop.current.position.y = 0.16 + Math.max(0, Math.sin(MathUtils.clamp((k - 0.62) / 0.38, 0, 1) * Math.PI)) * 0.5;
  });
  return (
    <group ref={all} scale={place.size}>
      <mesh geometry={stone} position-y={-0.14}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
      <Turf seed={n + 5} />
      <mesh geometry={dais} rotation-x={-Math.PI / 2} rotation-z={0} position-y={0.05}><meshBasicMaterial color={METAL[n][0]} toneMapped={false} /></mesh>
      <mesh geometry={dais} rotation-x={-Math.PI / 2} position-y={0.03} scale={[1.06, 1.06, 0.9]}><meshBasicMaterial color={METAL[n][1]} toneMapped={false} /></mesh>
      <Glow map={glow} at={[0, 0.2, 0.5]} size={2.7} colour={METAL[n][0]} power={0.4} />
      {n === 0 && <mesh position={[0, 2.4, -0.5]}><planeGeometry args={[2.3, 4.8]} /><meshBasicMaterial map={beam} transparent opacity={0.55} depthWrite={false} blending={AdditiveBlending} toneMapped={false} /></mesh>}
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

export default function StarIsles3D({ spots, board, narrow }: { spots: Spot[]; /** A new board brings the islands up again. */ board: string; narrow: boolean }) {
  const box = useRef<HTMLDivElement>(null), [seen, setSeen] = useState(true);
  // Rests while you are down in the list.
  useEffect(() => { const o = new IntersectionObserver(([e]) => setSeen(e.isIntersecting)); o.observe(box.current!); return () => o.disconnect(); }, []);
  return (
    <div ref={box} style={{ position: "absolute", inset: 0 }}><ArenaErrorBoundary fallback={null} resetKey={board}>
      <Canvas frameloop={seen ? "always" : "never"} dpr={[1, 2]} camera={{ fov: 40, position: [0, 1.15, 9] }} style={{ position: "absolute", inset: 0 }}>
        <Framing narrow={narrow} />
        <Scene spots={spots} board={board} narrow={narrow} />
        <hemisphereLight args={["#ffe9f4", "#b48ae0", 1.25]} />
        <directionalLight position={[2.5, 5, 6]} intensity={1.8} color="#ffeccf" />
        <directionalLight position={[-3, 3.5, -4]} intensity={1.7} color="#ffb3dc" />
      </Canvas>
    </ArenaErrorBoundary></div>
  );
}

function Scene({ spots, board, narrow }: { spots: Spot[]; board: string; narrow: boolean }) {
  const glow = usePaint(paintGlow), sky = usePaint(paintSky);
  return (
    <>
      <color attach="background" args={["#1c1560"]} />
      <mesh position={[0, 1.6, -16]}><planeGeometry args={[narrow ? 34 : 56, 25]} /><meshBasicMaterial map={sky} toneMapped={false} /></mesh>
      <BigStar glow={glow} at={[0, narrow ? 4.35 : 3.2, -4]} size={narrow ? 1.45 : 1.3} />
      <Falling glow={glow} />
      <Bank make={paintBank(4, ["#b06cc6", "#ef9cc6", "#ffd3cc"])} at={[0, -2.1, -4]} size={[narrow ? 20 : 34, 5]} speed={0.07} />
      {PLACES[narrow ? "narrow" : "wide"].map((p, i) => <Isle key={board + i} n={i} place={p} spot={spots[i]} glow={glow} />)}
      <Bank make={paintBank(9, ["#7b4bb8", "#8d5ccb", "#a274dc"])} at={[0, -3.05, 2.1]} size={[narrow ? 13 : 24, 3.2]} speed={-0.09} />
      <Lights glow={glow} count={narrow ? 46 : 80} wide={narrow ? 3 : 6} />
    </>
  );
}
