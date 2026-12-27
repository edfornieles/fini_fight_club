/** The offering tray in the team room: a low lacquered table under a paper lantern, holding the
 *  pantry's treats as little 3D foods. Tap a treat and it floats, glowing, to a Fini, who eats it. */
import { useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import type { Group } from "three";
import { PANTRY_SNACKS, type SnackKind } from "../../game/energy";

export function Food({ kind }: { kind: SnackKind }) {
  switch (kind) {
    case "strawberry":
      return (
        <group>
          <mesh position={[0, 0.07, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.075, 0.15, 14]} /><meshStandardMaterial color="#ff3b5c" roughness={0.45} /></mesh>
          <mesh position={[0, 0.15, 0]}><coneGeometry args={[0.06, 0.035, 6]} /><meshStandardMaterial color="#3fae4a" /></mesh>
        </group>
      );
    case "cookie":
      return (
        <group>
          <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[0.1, 0.1, 0.035, 20]} /><meshStandardMaterial color="#d99a55" roughness={0.9} /></mesh>
          {[[0.03, 0.02], [-0.04, -0.01], [0.0, -0.05], [-0.02, 0.05]].map(([x, z], i) => (
            <mesh key={i} position={[x, 0.05, z]}><sphereGeometry args={[0.014, 8, 8]} /><meshStandardMaterial color="#4a2a17" /></mesh>
          ))}
        </group>
      );
    case "honeycake":
      return (
        <group>
          <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[0.1, 0.11, 0.1, 22]} /><meshStandardMaterial color="#f4d9a8" /></mesh>
          <mesh position={[0, 0.105, 0]}><cylinderGeometry args={[0.103, 0.103, 0.02, 22]} /><meshStandardMaterial color="#ffc21a" roughness={0.2} /></mesh>
        </group>
      );
    case "jelly":
      return (
        <group>
          {["#ff7ab0", "#ffd36b", "#7fe0c4"].map((c, i) => (
            <mesh key={i} position={[0, 0.03 + i * 0.045, 0]}><cylinderGeometry args={[0.085 - i * 0.012, 0.09 - i * 0.012, 0.045, 20]} /><meshPhysicalMaterial color={c} transmission={0.4} roughness={0.15} /></mesh>
          ))}
        </group>
      );
    case "picnic":
      return (
        <group>
          <mesh position={[0, 0.06, 0]}><boxGeometry args={[0.2, 0.11, 0.14]} /><meshStandardMaterial color="#c98a4b" roughness={0.95} /></mesh>
          <mesh position={[0, 0.125, 0]}><boxGeometry args={[0.21, 0.02, 0.15]} /><meshStandardMaterial color="#e94b4b" /></mesh>
        </group>
      );
  }
}

const SPOTS: [number, number][] = [[-0.42, 0], [-0.21, 0.04], [0, 0], [0.21, 0.04], [0.42, 0]];

/** Low table + lantern, with one of each treat you have on it. `big` (phones) makes the treats
 *  large enough to tap and spreads them out, so their counts don't cover each other. */
export function OfferingShrine({ pantry, onOffer, position = [0, 0, 1.55], big = false }: { big?: boolean;  pantry: Partial<Record<SnackKind, number>>; onOffer: (kind: SnackKind) => void; position?: [number, number, number] }) {
  const lantern = useRef<Group>(null);
  useFrame(({ clock }) => { if (lantern.current) lantern.current.rotation.z = Math.sin(clock.elapsedTime * 0.8) * 0.04; });
  const kinds = (Object.keys(PANTRY_SNACKS) as SnackKind[]).filter((k) => (pantry[k] ?? 0) > 0).slice(0, 5);
  const gap = Math.min(0.42, 0.92 / Math.max(1, kinds.length - 1));
  return (
    <group position={position} scale={big ? 1.6 : 1}>
      {/* lacquer tray table */}
      <mesh position={[0, 0.16, 0]} castShadow receiveShadow><boxGeometry args={[1.15, 0.05, 0.42]} /><meshStandardMaterial color="#b3322a" roughness={0.35} /></mesh>
      {[[-0.5, -0.16], [0.5, -0.16], [-0.5, 0.16], [0.5, 0.16]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.07, z]}><boxGeometry args={[0.05, 0.14, 0.05]} /><meshStandardMaterial color="#2a1a14" /></mesh>
      ))}
      {/* paper lantern on a little post; on phones it would stand in front of a Fini's face */}
      {!big && <><mesh position={[0.68, 0.32, -0.05]}><cylinderGeometry args={[0.012, 0.012, 0.64, 6]} /><meshStandardMaterial color="#2a1a14" /></mesh>
      <group ref={lantern} position={[0.68, 0.66, -0.05]}>
        <mesh><sphereGeometry args={[0.11, 18, 14]} /><meshStandardMaterial color="#fff1c9" emissive="#ffb85c" emissiveIntensity={0.9} /></mesh>
        <pointLight color="#ffc979" intensity={0.6} distance={2.2} />
      </group></>}
      {kinds.map((k, i) => (
        <group key={k} position={big ? [(i - (kinds.length - 1) / 2) * gap, 0.185, 0] : [SPOTS[i][0], 0.185, SPOTS[i][1]]}
          onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onOffer(k); }}
          onPointerOver={() => (document.body.style.cursor = "pointer")}
          onPointerOut={() => (document.body.style.cursor = "")}>
          <Food kind={k} />
          {big && <mesh position={[0, 0.08, 0.05]}><boxGeometry args={[gap, 0.42, 0.4]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>}
          <Html position={[0, -0.02, big ? 0.24 : 0.14]} center distanceFactor={big ? 7 : 9} style={{ pointerEvents: "none" }}>
            <span style={{ font: "700 10px Fredoka, sans-serif", background: "#fff", borderRadius: 99, padding: "0 5px", border: "1px solid #111" }}>×{pantry[k]}</span>
          </Html>
        </group>
      ))}
      {!kinds.length && (
        <Html position={[0, 0.3, 0]} center distanceFactor={9} style={{ pointerEvents: "none" }}>
          <span style={{ font: "600 11px Fredoka, sans-serif", background: "#fffbe8", borderRadius: 10, padding: "3px 8px", border: "1px solid #111", whiteSpace: "nowrap" }}>The offering tray is empty: win treats in cups</span>
        </Html>
      )}
    </group>
  );
}

/** A treat drifting in a soft arc from the tray to a Fini's mouth, glowing as it goes. */
export function FlyingSnack({ kind, from, to, start, dur = 1.1 }: { kind: SnackKind; from: [number, number, number]; to: [number, number, number]; start: number; dur?: number }) {
  const g = useRef<Group>(null);
  useFrame(({ clock }) => {
    const el = g.current;
    if (!el) return;
    const t = Math.min(1, (clock.elapsedTime - start) / dur);
    const e = t * t * (3 - 2 * t);
    el.position.set(from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e + Math.sin(Math.PI * e) * 0.7, from[2] + (to[2] - from[2]) * e);
    el.rotation.y += 0.08;
    el.scale.setScalar(1 + Math.sin(Math.PI * e) * 0.5 - (t > 0.9 ? (t - 0.9) * 8 : 0));
  });
  return (
    <group ref={g} position={from}>
      <Food kind={kind} />
      <pointLight color="#fff0b0" intensity={0.5} distance={1} />
    </group>
  );
}
