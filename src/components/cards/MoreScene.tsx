/** Two cards trading places, and treats that can't keep still. One picture lies over both panels, so a phone draws it once. */
import { useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { type BufferGeometry, Group, type Material, Mesh } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useOnScreen } from "../../hooks/useOnScreen";
import { itemModel, type ItemId } from "../three/itemModels";
import { SwapFx } from "./SwapFx";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (u: number) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);

export default function MoreScene({ mine, theirs, narrow }: { mine: number; theirs: number; narrow: boolean }) {
  const [box, onScreen] = useOnScreen(), dark = useRef(-1);
  // The panel behind them goes dark, so the light shows.
  const dim = (to: number) => {
    if (Math.abs(to - dark.current) < 0.004) return;
    dark.current = to;
    box.current?.parentElement?.style.setProperty("--dim", to.toFixed(3));
  };
  return (
    <div ref={box} className="more__scene" aria-hidden="true">
      <Canvas frameloop={onScreen ? "always" : "never"} dpr={[1, 1.75]} camera={{ fov: 26, position: [0, 0, 12] }} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <hemisphereLight args={["#ffffff", "#ffd2a0", 1.5]} />
        <directionalLight position={[-3, 6, 6]} intensity={2.1} />
        <Both mine={mine} theirs={theirs} narrow={narrow} onDim={dim} />
      </Canvas>
    </div>
  );
}

function Both({ mine, theirs, narrow, onDim }: { mine: number; theirs: number; narrow: boolean; onDim: (dark: number) => void }) {
  const { width: w, height: h } = useThree((s) => s.viewport);
  return narrow ? (
    <>
      <group position={[0, h * 0.333, 0]} scale={Math.min(w * 0.215, h * 0.106)}><SwapFx ids={[mine, theirs]} still={calm()} onDim={onDim} /></group>
      <group position={[0, -h * 0.185, 0]} scale={Math.min(w * 0.315, h * 0.185)}><Treats /></group>
    </>
  ) : (
    <>
      <group position={[-w * 0.255, h * 0.1, 0]} scale={h * 0.24}><SwapFx ids={[mine, theirs]} still={calm()} onDim={onDim} /></group>
      <group position={[w * 0.255, h * 0.09, 0]} scale={h * 0.27}><Treats /></group>
    </>
  );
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
