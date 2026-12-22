import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { useDojoCareer } from "../../state/dojoStore";
import type { SouvenirId } from "../../game/dojo";

export function Friendship({ id }: { id: number }) {
  const n = useDojoCareer((s) => s.bonds[id] ?? 0);
  const orbit = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (orbit.current) orbit.current.rotation.y = clock.elapsedTime * 0.65;
  });
  if (n < 2) return null;
  const count = n >= 12 ? 6 : n >= 5 ? 3 : 1;
  const color = n >= 12 ? "#ffd33a" : n >= 5 ? "#f783c7" : "#83ebd1";
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.024}>
        <torusGeometry args={[0.48, 0.019, 8, 40]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <group ref={orbit}>
        {Array.from({ length: count }, (_, i) => {
          const a = (i * 2 * Math.PI) / count;
          return (
            <mesh
              key={i}
              position={[Math.cos(a) * 0.55, 0.14 + Math.sin(a * 2) * 0.045, Math.sin(a) * 0.55]}
              scale={[0.048, 0.096, 0.048]}
            >
              <octahedronGeometry />
              <meshBasicMaterial color={i % 2 ? "#fff7bb" : color} toneMapped={false} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

function Keepsake({ kind }: { kind: SouvenirId }) {
  switch (kind) {
    case "cup":
      return (
        <group>
          <mesh position-y={0.1}>
            <cylinderGeometry args={[0.09, 0.25, 0.2]} />
            <meshStandardMaterial color="#914030" />
          </mesh>
          <mesh position-y={0.38}>
            <cylinderGeometry args={[0.32, 0.1, 0.41, 24]} />
            <meshStandardMaterial color="#ffbc21" metalness={0.35} />
          </mesh>
          {[-1, 1].map((d) => (
            <mesh key={d} position={[d * 0.27, 0.44, 0]}>
              <torusGeometry args={[0.125, 0.035, 8, 20]} />
              <meshStandardMaterial color="#ffcc49" />
            </mesh>
          ))}
        </group>
      );
    case "tv":
      return (
        <group>
          <mesh position-y={0.31}>
            <boxGeometry args={[0.77, 0.6, 0.42]} />
            <meshStandardMaterial color="#c96740" />
          </mesh>
          <mesh position={[0, 0.32, 0.22]}>
            <boxGeometry args={[0.61, 0.44, 0.03]} />
            <meshBasicMaterial color="#8be8db" />
          </mesh>
          {[-1, 1].map((d) => (
            <mesh key={d} position={[d * 0.12, 0.34, 0.25]}>
              <sphereGeometry args={[0.033]} />
              <meshBasicMaterial color="#393048" />
            </mesh>
          ))}
        </group>
      );
    case "flower":
    case "mushroom":
      return (
        <group>
          <mesh position-y={0.22}>
            <cylinderGeometry args={[0.13, 0.2, 0.44]} />
            <meshStandardMaterial color="#ffe1a5" />
          </mesh>
          {kind === "mushroom" ? (
            <mesh position-y={0.42} scale={[1, 0.8, 1]}>
              <sphereGeometry args={[0.36, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color="#ff774b" emissive="#a93619" />
            </mesh>
          ) : (
            <>
              {Array.from({ length: 6 }, (_, i) => (
                <mesh
                  key={i}
                  position={[0.19 * Math.cos((i * Math.PI) / 3), 0.58 + 0.19 * Math.sin((i * Math.PI) / 3), 0]}
                >
                  <sphereGeometry args={[0.13]} />
                  <meshStandardMaterial color="#ff96c2" />
                </mesh>
              ))}
              <mesh position={[0, 0.58, 0.08]}>
                <sphereGeometry args={[0.13]} />
                <meshStandardMaterial color="gold" />
              </mesh>
            </>
          )}
        </group>
      );
    case "rug":
      return (
        <mesh scale={[1.25, 0.02, 0.57]}>
          <sphereGeometry />
          <meshStandardMaterial color="#f1b04f" />
        </mesh>
      );
    case "cushion":
      return (
        <mesh scale={[0.59, 0.19, 0.46]} position-y={0.15}>
          <sphereGeometry />
          <meshStandardMaterial color="#88aedf" />
        </mesh>
      );
  }
}
export function PrizeShelf() {
  const { souvenirs, cupsWon, tierWins } = useDojoCareer();
  if (!cupsWon) return null;
  const decor = [
    ...new Set<SouvenirId>(["cup", ...souvenirs.filter((x) => x !== "rug" && x !== "cushion"), ...souvenirs]),
  ];
  return (
    <group>
      {(["meadow", "sunset", "moonlit"] as const).map((tier, i) =>
        tierWins[tier] ? (
          <group key={tier} position={[-1.68 + i * 0.36, 1.44, -3.9]}>
            <mesh position-y={-0.19}>
              <boxGeometry args={[0.22, 0.48, 0.035]} />
              <meshStandardMaterial color={["#6bce99", "#f08858", "#6154a5"][i]} />
            </mesh>
            <mesh position-z={0.05} rotation-x={Math.PI / 2}>
              <cylinderGeometry args={[0.157, 0.157, 0.062, 12]} />
              <meshStandardMaterial color="#ffd457" metalness={0.25} />
            </mesh>
            <mesh position-z={0.098}>
              <octahedronGeometry args={[0.09]} />
              <meshStandardMaterial color={["#279765", "#e65135", "#6940bf"][i]} />
            </mesh>
          </group>
        ) : null,
      )}
      {decor.map((kind, i) => {
        const floor = kind === "rug" || kind === "cushion";
        return (
          <group
            key={kind}
            position={
              floor
                ? [kind === "rug" ? 0 : 1.68, 0.025, 1.24]
                : [[-1.43, 1.43, -0.49, 0.49][i] ?? 0, 0.24, -3.35]
            }
          >
            {!floor && (
              <mesh position-y={0.08}>
                <cylinderGeometry args={[0.44, 0.47, 0.16, 24]} />
                <meshStandardMaterial color="#904f33" />
              </mesh>
            )}
            <group position-y={floor ? 0 : 0.16}>
              <Keepsake kind={kind} />
            </group>
          </group>
        );
      })}
    </group>
  );
}
