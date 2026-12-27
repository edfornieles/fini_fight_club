/** Two cards trading places, and treats that can't keep still. One picture lies over both panels, so a phone draws it once. */
import { useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { type BufferGeometry, Group, type Material, Mesh } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useOnScreen } from "../../hooks/useOnScreen";
import { Foil, useStudio } from "../home/foil";
import { useCardBack, useCardFront, useCardShape } from "../home/PackCards";
import { itemModel, type ItemId } from "../three/itemModels";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (u: number) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);

export default function MoreScene({ mine, theirs, narrow }: { mine: number; theirs: number; narrow: boolean }) {
  const [box, onScreen] = useOnScreen();
  return (
    <div ref={box} className="more__scene" aria-hidden="true">
      <Canvas frameloop={onScreen ? "always" : "never"} dpr={[1, 1.75]} camera={{ fov: 26, position: [0, 0, 12] }} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <hemisphereLight args={["#ffffff", "#ffd2a0", 1.5]} />
        <directionalLight position={[-3, 6, 6]} intensity={2.1} />
        <Both mine={mine} theirs={theirs} narrow={narrow} />
      </Canvas>
    </div>
  );
}

function Both({ mine, theirs, narrow }: { mine: number; theirs: number; narrow: boolean }) {
  const { width: w, height: h } = useThree((s) => s.viewport);
  return narrow ? (
    <>
      <group position={[0, h * 0.3, 0]} scale={w * 0.285}><Trade ids={[mine, theirs]} /></group>
      <group position={[0, -h * 0.185, 0]} scale={w * 0.315}><Treats /></group>
    </>
  ) : (
    <>
      <group position={[-w * 0.255, h * 0.1, 0]} scale={h * 0.285}><Trade ids={[mine, theirs]} /></group>
      <group position={[w * 0.255, h * 0.09, 0]} scale={h * 0.27}><Treats /></group>
    </>
  );
}

const REST = 1.5, MOVE = 1.15;
/** They wait side by side, then swing around each other, spinning, and land in each other's place. */
function Trade({ ids }: { ids: [number, number] }) {
  const env = useStudio(), shape = useCardShape(), back = useCardBack(), one = useCardFront(ids[0], true), two = useCardFront(ids[1], true);
  const cards = useRef<(Group | null)[]>([]);
  useFrame(({ clock }) => {
    const t = calm() ? 0 : clock.elapsedTime, turn = Math.floor(t / (REST + MOVE)), u = ease(Math.max(0, (t % (REST + MOVE)) - REST) / MOVE), a = Math.PI * (turn + u), lift = Math.sin(u * Math.PI);
    cards.current.forEach((c, i) => {
      if (!c) return;
      const at = a + i * Math.PI, side = -Math.cos(at), bob = Math.sin(t * 2 + i * 2) * 0.035 * (1 - lift);
      // One goes over, the other under.
      c.position.set(side * 0.8, bob + Math.sin(at) * (turn % 2 ? -1 : 1) * 0.5, Math.sin(at) * 0.9 - side * 0.05);
      c.rotation.set(0, Math.PI * 2 * u + side * -0.22 + Math.sin(t * 1.1 + i) * 0.1 * (1 - lift), side * -0.13);
    });
  });
  return <>{[one, two].map((front, i) => (
    <group key={i} ref={(g) => { cards.current[i] = g; }} scale={0.8}>
      <mesh geometry={shape}><Foil map={front} env={env} cut /></mesh>
      <mesh geometry={shape} rotation-y={Math.PI} position-z={-0.012}><Foil map={back} env={env} cut /></mesh>
    </group>
  ))}</>;
}

/** Which, where, how big, and how it leans. The jar stands in the middle. */
const PILE: [ItemId, x: number, y: number, z: number, size: number, lean: number][] = [
  ["honey", 0, 0.05, 0, 1.15, 0.04], ["fizzy_pop", -0.98, 0.1, -0.3, 1.05, 0.2], ["shell_up", 1, 0.12, -0.35, 1, -0.16],
  ["berry", -0.56, -0.52, 0.7, 0.72, 0.3], ["acorn", 0.62, -0.5, 0.7, 0.72, -0.28], ["chili", 0.5, 0.72, -0.6, 0.8, -0.3],
];
/** A model as one mesh for each colour, because some have dozens of small parts. */
function light(id: ItemId) {
  const whole = itemModel(id), by = new Map<Material, BufferGeometry[]>(), out = new Group();
  whole.updateMatrixWorld(true);
  whole.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(), mat = m.material as Material;
    for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    by.set(mat, [...(by.get(mat) ?? []), g.applyMatrix4(m.matrixWorld)]);
  });
  by.forEach((gs, mat) => out.add(new Mesh(mergeGeometries(gs), mat)));
  return out;
}
function Treats() {
  const all = useMemo(() => PILE.map(([id]) => light(id)), []), at = useRef<(Group | null)[]>([]);
  useFrame(({ clock }) => {
    const t = calm() ? 0 : clock.elapsedTime;
    at.current.forEach((g, i) => {
      if (!g) return;
      const [, x, y, z, size, lean] = PILE[i];
      // They hop one after another, each with a spin, like something is cooking.
      const u = Math.min(1, ((t + 4.2 - i * 0.42) % 4.2) / 0.85), up = t ? Math.sin(u * Math.PI) : 0, land = u >= 1 && t ? Math.exp(-(((t + 4.2 - i * 0.42) % 4.2) - 0.85) * 7) * 0.16 : 0;
      g.position.set(x * (1 + up * 0.12), y + up * 0.3 - land * 0.2, z);
      g.rotation.set(0.12, Math.sin(t * 0.9 + i * 2) * 0.35 + (t ? ease(u) * Math.PI * 2 : 0), lean + Math.sin(t * 1.6 + i) * 0.05);
      g.scale.set(size * (1 + land), size * (1 - land + up * 0.06), size * (1 + land));
    });
  });
  return <>{all.map((g, i) => <group key={i} ref={(o) => { at.current[i] = o; }}><primitive object={g} /></group>)}</>;
}
