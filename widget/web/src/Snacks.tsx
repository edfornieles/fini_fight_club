/** Things to eat and the ball, modelled from simple shapes. */
import { useMemo } from "react";
import { LatheGeometry, Shape, Vector2 } from "three";

export const SNACKS = ["strawberry", "cookie", "cupcake"] as const;
export type Snack = (typeof SNACKS)[number];
const M = ({ c, r = 0.55 }: { c: string; r?: number }) => <meshStandardMaterial color={c} roughness={r} emissive={c} emissiveIntensity={0.12} />;
const lathe = (pts: [number, number][]) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), 26);

export function SnackModel({ kind }: { kind: Snack }) {
  const g = useMemo(() => ({
    berry: lathe([[0, -0.2], [0.05, -0.185], [0.11, -0.12], [0.16, -0.02], [0.175, 0.06], [0.15, 0.13], [0.08, 0.165], [0, 0.17]]),
    case: lathe([[0, -0.17], [0.12, -0.17], [0.175, 0], [0.165, 0.01], [0, 0.01]]),
    icing: lathe([[0, 0.24], [0.03, 0.225], [0.055, 0.18], [0.1, 0.165], [0.115, 0.12], [0.16, 0.1], [0.185, 0.04], [0.17, 0], [0, 0]]),
  }), []);
  if (kind === "strawberry") return (
    <group>
      <mesh geometry={g.berry} castShadow><M c="#ff4d6a" r={0.35} /></mesh>
      {Array.from({ length: 16 }, (_, i) => { const a = i * 2.4, y = 0.1 - (i / 16) * 0.24, r = 0.172 - Math.max(0, -y + 0.02) * 0.62; return <mesh key={i} position={[Math.cos(a) * r, y, Math.sin(a) * r]} scale={[0.011, 0.017, 0.011]}><sphereGeometry args={[1, 6, 5]} /><M c="#ffe9a3" /></mesh>; })}
      {Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[Math.cos(i * 1.047) * 0.07, 0.17, Math.sin(i * 1.047) * 0.07]} rotation={[0, -i * 1.047, -0.25]} scale={[0.085, 0.016, 0.036]}><sphereGeometry args={[1, 10, 6]} /><M c="#58b368" /></mesh>)}
      <mesh position-y={0.21}><cylinderGeometry args={[0.012, 0.016, 0.09, 6]} /><M c="#4a9a58" /></mesh>
    </group>
  );
  if (kind === "cookie") return (
    <group rotation-x={0.25}>
      <mesh rotation-x={Math.PI / 2} scale={[1, 1, 1]} castShadow><cylinderGeometry args={[0.19, 0.2, 0.065, 28]} /><M c="#e0a45c" r={0.9} /></mesh>
      {[[0, 0.02], [0.1, 0.08], [-0.09, 0.09], [-0.1, -0.07], [0.07, -0.1], [0.02, 0.14], [0.13, -0.02]].map(([x, y], i) => <mesh key={i} position={[x, y, 0.034]} scale={[0.03, 0.026, 0.018]}><sphereGeometry args={[1, 9, 7]} /><M c="#6b3f2a" /></mesh>)}
    </group>
  );
  return (
    <group>
      <mesh geometry={g.case} castShadow><M c="#8ee0d0" r={0.8} /></mesh>
      <mesh geometry={g.icing} castShadow><M c="#ff9ccb" r={0.4} /></mesh>
      <mesh position-y={0.265}><sphereGeometry args={[0.042, 14, 12]} /><M c="#ff3f5f" r={0.25} /></mesh>
      {Array.from({ length: 12 }, (_, i) => <mesh key={i} position={[Math.cos(i * 2.4) * 0.145, 0.105 + (i % 3) * 0.018, Math.sin(i * 2.4) * 0.145]} rotation={[i, i * 2, 0]} scale={[0.008, 0.022, 0.008]}><sphereGeometry args={[1, 6, 5]} /><M c={["#ffd84d", "#6fd3ff", "#ffffff"][i % 3]} /></mesh>)}
    </group>
  );
}

export function Ball() {
  const star = useMemo(() => {
    const s = new Shape();
    for (let i = 0; i < 10; i++) s[i ? "lineTo" : "moveTo"](Math.sin((i * Math.PI) / 5) * (i % 2 ? 0.045 : 0.095), Math.cos((i * Math.PI) / 5) * (i % 2 ? 0.045 : 0.095));
    return s;
  }, []);
  return (
    <group>
      <mesh castShadow><sphereGeometry args={[0.2, 30, 22]} /><M c="#7c6bf2" r={0.3} /></mesh>
      <mesh scale={[1.012, 0.34, 1.012]}><sphereGeometry args={[0.2, 30, 14]} /><M c="#ffffff" r={0.4} /></mesh>
      {[0, 1, 2, 3].map((i) => <mesh key={i} rotation-y={(i * Math.PI) / 2} position={[Math.sin((i * Math.PI) / 2) * 0.206, 0, Math.cos((i * Math.PI) / 2) * 0.206]} scale={0.62}><shapeGeometry args={[star]} /><meshBasicMaterial color="#ff7eb6" toneMapped={false} /></mesh>)}
    </group>
  );
}
