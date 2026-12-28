/** The team's shelf: three planks of things they have won. What hasn't been won yet is only a shadow on the wall. */
import { useEffect, useMemo, useRef } from "react";
import { Canvas, type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { Box3, CanvasTexture, Color, type Group, type Material, Mesh, MeshBasicMaterial, PerspectiveCamera, SRGBColorSpace } from "three";
import { point, unpoint } from "./DojoHall";

export type OnShelf = { id: string; make: () => Group; have: boolean; n: number };
type Props = { rows: OnShelf[][]; picked: string | null; /** Goes up with every press. */ presses: number; /** Clear space for the words above, in pixels. */ top: number; awake: boolean; onPick: (id: string) => void };

const WIDE = 4.4, FOV = 20, SHADE = "#5a332c";
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function ShelfScene({ awake, ...props }: Props) {
  return (
    <Canvas flat dpr={[1, 2]} frameloop={awake ? "always" : "never"} camera={{ fov: FOV, position: [0, 0, 12] }} aria-hidden="true">
      <Shelves {...props} />
    </Canvas>
  );
}

function Shelves({ rows, picked, presses, top, onPick }: Omit<Props, "awake">) {
  const { size, camera } = useThree(), high = (WIDE * size.height) / size.width, head = (WIDE * top) / size.width, row = (high - head - 0.16) / rows.length;
  useEffect(() => {
    const cam = camera as PerspectiveCamera;
    cam.position.set(0, 0.35, high / 2 / Math.tan((FOV * Math.PI) / 360)); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
  }, [camera, high]);
  const wood = useMemo(() => {
    const c = document.createElement("canvas"); c.width = 1024; c.height = 64;
    const g = c.getContext("2d")!, shade = g.createLinearGradient(0, 0, 0, 64);
    shade.addColorStop(0, "#d28a48"); shade.addColorStop(0.7, "#a9602c"); shade.addColorStop(1, "#7d421f"); g.fillStyle = shade; g.fillRect(0, 0, 1024, 64);
    for (let i = 0; i < 46; i++) { g.fillStyle = i % 3 ? "rgba(110,52,18,.16)" : "rgba(255,226,160,.16)"; g.fillRect((i * 167) % 1024, 0, 3 + (i % 4), 64); }
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
  }, []);
  useEffect(() => () => wood.dispose(), [wood]);
  return rows.map((things, r) => {
    const floor = high / 2 - head - row * (r + 1) + 0.12, place = (WIDE - 0.3) / things.length, big = Math.min(row * 0.8, place * 0.86, 1.15);
    return (
      <group key={r} position-y={floor}>
        <mesh position={[0, -0.02, 0]}><boxGeometry args={[WIDE - 0.2, 0.04, 0.62]} /><meshBasicMaterial color="#f6c67c" /></mesh>
        <mesh position={[0, -0.1, 0.02]}><boxGeometry args={[WIDE - 0.2, 0.12, 0.6]} /><meshBasicMaterial map={wood} /></mesh>
        <mesh position={[0, -0.25, -0.3]}><planeGeometry args={[WIDE - 0.3, 0.2]} /><meshBasicMaterial color="#2a1016" transparent opacity={0.28} depthWrite={false} /></mesh>
        {things.map((t, i) => <Thing key={t.id} {...t} x={(i - (things.length - 1) / 2) * place} size={big} beat={picked === t.id ? presses : 0} phase={r * 2 + i} onPress={() => onPick(t.id)} />)}
      </group>
    );
  });
}

function Thing({ make, have, n, x, size, beat, phase, onPress }: OnShelf & { x: number; size: number; beat: number; phase: number; onPress: () => void }) {
  const g = useRef<Group>(null), since = useRef(9);
  const { model, foot } = useMemo(() => {
    const model = make();
    const foot = -new Box3().setFromObject(model).min.y;
    if (!have) model.children.forEach((o, i) => { const m = o as Mesh; (m.material as Material).dispose(); m.material = new MeshBasicMaterial({ color: new Color(SHADE) }); m.visible = i === 0; });
    return { model, foot };
  }, [make, have]);
  useEffect(() => () => model.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as Material).dispose(); } }), [model]);
  useEffect(() => { if (beat) since.current = 0; }, [beat]);
  useFrame(({ clock }, dt) => {
    const o = g.current; if (!o || calm()) return;
    const s = (since.current += Math.min(dt, 0.05)), hop = s < 0.6 ? Math.sin((s / 0.6) * Math.PI) : 0, land = s > 0.6 ? Math.exp(-(s - 0.6) * 9) * 0.12 : 0;
    o.position.y = hop * (have ? 0.16 : 0.04) * size;
    o.rotation.y = have ? Math.sin(clock.elapsedTime * 0.7 + phase) * 0.16 + (s < 0.8 ? (1 - Math.cos((s / 0.8) * Math.PI)) * Math.PI : 0) : 0;
    o.scale.set(1 + land, 1 - land, 1 + land);
  });
  const tag = useMemo(() => {
    if (n < 2) return null;
    const c = document.createElement("canvas"); c.width = c.height = 96;
    const d = c.getContext("2d")!; d.fillStyle = "#fff4d9"; d.beginPath(); d.roundRect(4, 14, 88, 72, [6, 6, 18, 18]); d.fill(); d.fillStyle = "#4a2413"; d.font = '700 48px "Familjen Grotesk"'; d.textAlign = "center"; d.textBaseline = "middle"; d.fillText(String(n), 48, 52, 78);
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
  }, [n]);
  useEffect(() => () => tag?.dispose(), [tag]);
  return (
    <group position={[x, 0, have ? 0.04 : -0.12]} onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onPress(); }} onPointerOver={point} onPointerOut={unpoint}>
      <mesh position-y={size / 2}><boxGeometry args={[size, size, 0.4]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      {have && <mesh rotation-x={-Math.PI / 2} position-y={0.004} scale={[size * 0.4, 0.16, 1]}><circleGeometry args={[1, 28]} /><meshBasicMaterial color="#7a3f1a" transparent opacity={0.4} depthWrite={false} /></mesh>}
      <group ref={g}><primitive object={model} scale={size} position-y={foot * size} /></group>
      {tag && <mesh position={[size * 0.34, -0.06, 0.33]} rotation-z={-0.08}><planeGeometry args={[0.26, 0.26]} /><meshBasicMaterial map={tag} transparent /></mesh>}
    </group>
  );
}
