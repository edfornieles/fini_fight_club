/** The Acorn Cup's world: an oak wood in autumn, with one great golden acorn that lights it. */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import {
  AdditiveBlending, BufferAttribute, CanvasTexture, Color, DoubleSide, type Group, type InstancedMesh, LatheGeometry, type Mesh, type MeshBasicMaterial, Object3D, SRGBColorSpace, Vector2, Vector3,
} from "three";
import { createRng } from "../../game/rng";
import { type DayPart, isDark } from "../../lib/dayparts";
import { PaintedMeadow } from "./PaintedMeadow";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const SUN = new Vector3(-0.5, 0.75, 0.6).normalize();

function draw(size: number, paint: (g: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  paint(c.getContext("2d")!, size);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
function useDrawn(make: () => CanvasTexture) {
  const t = useMemo(make, []);
  useEffect(() => () => t.dispose(), [t]);
  return t;
}

const glow = () => draw(128, (g, s) => {
  const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  r.addColorStop(0, "#ffe9a8");
  r.addColorStop(0.3, "#b87a2466");
  r.addColorStop(1, "#00000000");
  g.fillStyle = r;
  g.fillRect(0, 0, s, s);
});

/** An oak leaf: round lobes down both sides of a rib. */
const oakLeaf = () => draw(64, (g) => {
  g.fillStyle = "#fff";
  for (const [y, w] of [[12, 7], [23, 13], [35, 15], [46, 10]]) for (const d of [-1, 1]) { g.beginPath(); g.ellipse(32 + d * w * 0.55, y, w * 0.72, 7, d * -0.45, 0, 7); g.fill(); }
  g.fillRect(27, 10, 10, 42);
  g.fillStyle = "#c9b8a0";
  g.fillRect(31, 8, 2.5, 54);
});

/** Turned on a lathe, then lit by hand like the trees around it. */
function turned(profile: [number, number][], tones: [string, string, string], bumps = 0) {
  const g = new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), 56);
  const pos = g.attributes.position, nor = g.attributes.normal, n = new Vector3(), c = new Color(), [dark, mid, light] = tones.map((t) => new Color(t)), out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const lit = n.fromBufferAttribute(nor, i).dot(SUN), a = Math.atan2(pos.getZ(i), pos.getX(i));
    const scale = bumps ? Math.sin(a * 14 + pos.getY(i) * 9) * Math.sin(a * 14 - pos.getY(i) * 9) * bumps : 0;
    c.copy(dark).lerp(mid, Math.min(1, Math.max(0, lit * 1.4 + 0.7 + scale))).lerp(light, Math.min(1, Math.max(0, (lit - 0.45) * 2 + scale)));
    out.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new BufferAttribute(out, 3));
  return g;
}

function GreatAcorn({ dark }: { dark: boolean }) {
  const light = useDrawn(glow), halo = useRef<Mesh>(null);
  const [nut, cap] = useMemo(() => [
    turned([[0, -1.5], [0.12, -1.42], [0.45, -1.2], [0.8, -0.75], [1.02, -0.1], [1.08, 0.45], [1, 0.8]], ["#c9742a", "#ffc23f", "#fff0a6"]),
    turned([[1.16, 0.5], [1.28, 0.62], [1.27, 0.85], [1.12, 1.16], [0.8, 1.42], [0.4, 1.56], [0.13, 1.6], [0.12, 1.95], [0, 1.98]], ["#5e341f", "#a4622f", "#dd9a4c"], 0.35),
  ], []);
  useEffect(() => () => { nut.dispose(); cap.dispose(); }, [nut, cap]);
  useFrame(({ clock }) => {
    (halo.current!.material as MeshBasicMaterial).opacity = (dark ? 0.95 : 0.7) + Math.sin(clock.elapsedTime * 1.3) * 0.06;
  });
  return (
    <group position={[2.4, 1.45, -7.4]} rotation={[0.1, 0, -0.2]} scale={1.25}>
      <mesh ref={halo} position-z={-0.6} scale={9.5} raycast={() => null}>
        <planeGeometry />
        <meshBasicMaterial map={light} transparent depthWrite={false} blending={AdditiveBlending} fog={false} toneMapped={false} />
      </mesh>
      <mesh geometry={nut}><meshBasicMaterial vertexColors fog={false} toneMapped={false} /></mesh>
      <mesh geometry={cap}><meshBasicMaterial vertexColors color={dark ? "#b9a3c4" : "#ffffff"} toneMapped={false} /></mesh>
    </group>
  );
}

/** A sawn oak trunk, with its rings on top. */
export function Stump({ at, r, h, tint = "#ffffff" }: { at: [number, number]; r: number; h: number; tint?: string }) {
  const rings = useDrawn(() => draw(256, (g, s) => {
    g.fillStyle = "#e8b878";
    g.fillRect(0, 0, s, s);
    for (let i = 1; i < 9; i++) {
      g.strokeStyle = i === 8 ? "#6b4226" : "#c08a50";
      g.lineWidth = i === 8 ? 16 : 4;
      g.beginPath();
      g.ellipse(s / 2 + 5 - i * 0.6, s / 2 - 3, i * 15.4, i * 15, 0.3, 0, 7);
      g.stroke();
    }
  }));
  const bark = useMemo(() => turned([[r * 1.3, 0], [r * 1.1, h * 0.25], [r, h * 0.6], [r, h]], ["#4a2c1c", "#7d4e2e", "#b87a48"], 0.4), [r, h]);
  useEffect(() => () => bark.dispose(), [bark]);
  return (
    <group position={[at[0], 0, at[1]]}>
      <mesh geometry={bark}><meshBasicMaterial vertexColors color={tint} toneMapped={false} side={DoubleSide} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={h}><circleGeometry args={[r, 40]} /><meshBasicMaterial map={rings} color={tint} toneMapped={false} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={h + 0.004} receiveShadow><circleGeometry args={[r, 40]} /><shadowMaterial color="#4a2a3c" opacity={0.4} depthWrite={false} /></mesh>
    </group>
  );
}

const COLOURS = ["#e8872e", "#ffd95f", "#c9502f", "#f2a93b", "#a83f2a"];
/** Oak leaves on their way down, and the ones that got there. */
function Falling({ count, tint }: { count: number; tint: string }) {
  const air = useRef<InstancedMesh>(null), lying = useRef<InstancedMesh>(null), leaf = useDrawn(oakLeaf);
  const still = useMemo(calm, []), o = useMemo(() => new Object3D(), []);
  const seeds = useMemo(() => {
    const rng = createRng(71);
    return Array.from({ length: count }, () => ({ x: rng.range(-6, 6), z: rng.range(-6, 2.2), at: rng.next(), speed: rng.range(0.07, 0.13), sway: rng.range(0.3, 0.8), size: rng.range(0.16, 0.27) }));
  }, [count]);
  const place = (t: number) => {
    seeds.forEach((s, i) => {
      const u = (s.at + t * s.speed) % 1, swing = Math.sin(t * 1.5 + s.at * 40);
      o.position.set(s.x + swing * s.sway - u * 1.6, 6.4 * (1 - u), s.z);
      o.rotation.set(swing * 0.9, t * 0.8 + s.at * 9, swing * 0.7 + s.at * 6);
      o.scale.setScalar(s.size * Math.min(1, u * 12, (1 - u) * 12));
      o.updateMatrix();
      air.current!.setMatrixAt(i, o.matrix);
    });
    air.current!.instanceMatrix.needsUpdate = true;
  };
  useLayoutEffect(() => {
    const rng = createRng(12), down = lying.current!, c = new Color();
    for (let i = 0; i < down.count; i++) {
      const a = rng.range(0, 6.28), r = Math.sqrt(rng.next());
      o.position.set(Math.cos(a) * r * 8, 0.012 + i * 0.0001, Math.sin(a) * r * 5 - 0.6);
      o.rotation.set(-Math.PI / 2, 0, rng.range(0, 6.28));
      o.scale.setScalar(rng.range(0.14, 0.24));
      o.updateMatrix();
      down.setMatrixAt(i, o.matrix);
      down.setColorAt(i, c.set(rng.pick(COLOURS)));
    }
    down.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < count; i++) air.current!.setColorAt(i, c.set(COLOURS[i % COLOURS.length]));
    place(3);
  }, [count]);
  useFrame(({ clock }) => { if (!still) place(clock.elapsedTime); });
  const look = <meshBasicMaterial map={leaf} color={tint} alphaTest={0.5} side={DoubleSide} toneMapped={false} />;
  return (
    <>
      <instancedMesh ref={air} args={[undefined, undefined, count]} frustumCulled={false} raycast={() => null}><planeGeometry />{look}</instancedMesh>
      <instancedMesh ref={lying} args={[undefined, undefined, 150]} frustumCulled={false} raycast={() => null}><planeGeometry />{look}</instancedMesh>
    </>
  );
}

/** Drifts instead of blinking, so it reads as something alive. */
function Fireflies({ count }: { count: number }) {
  const all = useRef<Group>(null);
  useFrame(({ clock }) => { all.current!.position.set(Math.sin(clock.elapsedTime * 0.3) * 0.4, 1.5 + Math.sin(clock.elapsedTime * 0.5) * 0.15, -1.6); });
  return <group ref={all}><Sparkles count={count} scale={[9, 2.8, 5]} size={7} speed={calm() ? 0 : 0.5} color="#ffd95f" opacity={0.95} /></group>;
}

const TINT: Partial<Record<DayPart, string>> = { evening: "#a79bd0", night: "#8f96d6", dusk: "#ffdcc8" };
export function AcornWood({ phase, light = false }: { phase: DayPart; light?: boolean }) {
  const tint = TINT[phase] ?? "#ffffff", dark = isDark(phase);
  return (
    <>
      <PaintedMeadow phase={phase} light={light} season="acorn" />
      <GreatAcorn dark={dark} />
      <Stump at={[-4.9, -2.9]} r={0.62} h={0.5} tint={tint} />
      <Stump at={[-2.9, -8.2]} r={0.6} h={1} tint={tint} />
      <Stump at={[5.2, -2.6]} r={0.6} h={0.45} tint={tint} />
      <Falling count={light ? 34 : 60} tint={tint} />
      <Fireflies count={dark ? 46 : 20} />
    </>
  );
}
