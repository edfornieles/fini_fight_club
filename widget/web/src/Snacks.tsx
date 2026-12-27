/** The same treats as in battles on fini.boo, a size to hand over, and a basket for picnics. */
import { useMemo } from "react";
import { itemModel } from "../../../src/components/three/itemModels";
import type { Treat } from "./care";

const M = ({ c }: { c: string }) => <meshStandardMaterial color={c} roughness={0.6} emissive={c} emissiveIntensity={0.12} />;
export const SnackModel = ({ kind }: { kind: Treat }) => (kind === "picnic" ? <Basket /> : <Item kind={kind} />);

function Item({ kind }: { kind: Exclude<Treat, "picnic"> }) {
  const model = useMemo(() => itemModel(kind), [kind]);
  return <primitive object={model} scale={0.42} />;
}
const Basket = () => (
  <group position-y={-0.06}>
    <mesh castShadow><cylinderGeometry args={[0.2, 0.16, 0.18, 24]} /><M c="#c98d4e" /></mesh>
    {[-0.05, 0.01, 0.07].map((y) => <mesh key={y} position-y={y} rotation-x={Math.PI / 2}><torusGeometry args={[0.187 + y * 0.2, 0.012, 8, 32]} /><M c="#a86f35" /></mesh>)}
    <mesh position-y={0.09} scale={[1, 0.35, 1]}><sphereGeometry args={[0.19, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><M c="#ff725a" /></mesh>
    <mesh position-y={0.09}><torusGeometry args={[0.17, 0.016, 10, 28, Math.PI]} /><M c="#a86f35" /></mesh>
  </group>
);
