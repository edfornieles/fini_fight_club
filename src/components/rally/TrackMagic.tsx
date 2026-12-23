import { beachBall, vinyl } from "./BeachBall";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { courses, starLoop, starPipe, obstacles, obstacleLane, road, tunnel, waterfall } from "../../game/rally/course";
import type { Race } from "../../game/rally/race";

// Sweep the arch along the actual racing line, including elevation on the bends.
function passage(roadFn: typeof road) {
  const positions: number[] = [],
    colors: number[] = [];
  function point(s: number, j: number) {
    const a = (j * Math.PI) / 20,
      p = roadFn(s, 9.6 * Math.cos(a));
    return [p.x, p.y + 10 * Math.sin(a) - 0.3, p.z];
  }
  for (let s = tunnel.from; s < tunnel.to; s++) {
    const rib = (s - tunnel.from) % 10 === 0 || s === tunnel.to - 1;
    for (let j = 0; j < 20; j++) {
      const a = point(s, j),
        b = point(s + 1, j),
        c = point(s + 1, j + 1),
        d = point(s, j + 1);
      positions.push(...a, ...b, ...c, ...a, ...c, ...d);
      const col = new T.Color(
        rib ? (j % 3 ? "#46748e" : "#83f8ec") : j === 2 || j === 17 ? "#63dad9" : j % 2 ? "#29365d" : "#334572",
      );
      for (let i = 0; i < 6; i++) colors.push(col.r, col.g, col.b);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  return geo;
}

function Falls({ race }: { race: Race }) {
  const stream = useRef<T.InstancedMesh>(null);
  const o = useMemo(() => new T.Object3D(), []);
  const drops = useMemo(
    () =>
      Array.from({ length: 144 }, (_, i) => {
        const s = waterfall.at + waterfall.span * ((i % 72) / 36 - 1);
        return { ...road(s, (i < 72 ? 1 : -1) * (8.7 + 0.55 * Math.sin(i * 6.1))), speed: 8 + (i % 9) };
      }),
    [],
  );
  useFrame(() => {
    const mesh = stream.current!;
    drops.forEach((p, i) => {
      const y = (i * 3.713 + race.elapsed * p.speed) % 15;
      o.position.set(p.x, p.y + 15 - y, p.z);
      o.scale.set(0.075, 0.5 + 1.1 * Math.sin(i) ** 2, 0.075);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={stream} args={[undefined, undefined, drops.length]} frustumCulled={false}>
      <sphereGeometry args={[1, 5, 5]} />
      <meshBasicMaterial color="#edffff" transparent opacity={0.78} depthWrite={false} />
    </instancedMesh>
  );
}

function Roller({ at, race }: { at: number; race: Race }) {
  const beach = race.track === "cove";
  const group = useRef<T.Group>(null);
  useFrame(() => {
    const lane = obstacleLane(at, race.elapsed),
      p = courses[race.track].road(at, lane);
    const g = group.current!;
    g.position.set(p.x, p.y + 0.06, p.z);
    g.rotation.y = p.yaw + Math.PI;
    g.rotation.order = "YXZ";
    g.rotation.z = -Math.atan(p.bank);
    g.children[1].rotation.z = -lane * (beach ? 1 / 1.08 : 0.85);
  });
  return (
    <group ref={group}>
      <mesh rotation-x={-Math.PI / 2}>
        <circleGeometry args={[1.22, 24]} />
        <meshBasicMaterial transparent opacity={0.4} color="#5c2218" />
      </mesh>
      {race.track === "star" ? (
        <group position-y={1.15}>
          {/* A glowing, faceted space rock that tumbles slowly */}
          <mesh rotation={[0.4, 0.2, 0.7]}>
            <icosahedronGeometry args={[1.05, 0]} />
            <meshStandardMaterial color="#6e58d8" emissive="#3b1f9e" emissiveIntensity={0.9} flatShading roughness={0.35} metalness={0.2} />
          </mesh>
          <mesh rotation={[0.4, 0.2, 0.7]} scale={1.18}>
            <icosahedronGeometry args={[1.05, 0]} />
            <meshBasicMaterial color="#c9b8ff" wireframe transparent opacity={0.5} />
          </mesh>
        </group>
      ) : beach ? (
        <group position-y={1.08}>
          <mesh geometry={beachBall} material={vinyl} scale={1.08} rotation={[0.58, 0.18, 0]} />
        </group>
      ) : (
        <group position-y={1.08}>
          <mesh scale={[0.93, 1.07, 0.93]}>
            <sphereGeometry args={[1, 20, 16]} />
            <meshStandardMaterial color="#ff9832" />
          </mesh>
          <mesh position-y={0.57} scale={[1, 0.57, 1]}>
            <sphereGeometry args={[1, 18, 12]} />
            <meshStandardMaterial color="#843c29" />
          </mesh>
          <mesh position-y={1.16} rotation-z={0.43}>
            <cylinderGeometry args={[0.1, 0.14, 0.57]} />
            <meshStandardMaterial color="#69301b" />
          </mesh>
          {[-1, 1].map((n) => (
            <group key={n}>
              <mesh position={[n * 0.34, 1.2, 0]} rotation-z={n * 0.5} scale={[0.41, 0.13, 0.24]}>
                <sphereGeometry />
                <meshStandardMaterial color="#94df39" />
              </mesh>
              <mesh position={[n * 0.32, -0.12, 0.87]} scale={[0.085, 0.15, 0.07]}>
                <sphereGeometry />
                <meshBasicMaterial color="#401e31" />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  );
}
export function TrackMagic({ race }: { race: Race }) {
  const arch = useMemo(() => passage(courses[race.track].road), [race.track]);
  return (
    <>
      {race.track !== "star" && (
        <mesh geometry={arch}>
          <meshBasicMaterial vertexColors side={T.DoubleSide} />
        </mesh>
      )}
      {race.track === "wood" && <Falls race={race} />}
      {obstacles.filter(({ at }) => race.track !== "star" || ((at < starLoop.at || at > starLoop.at + starLoop.n) && (at < starPipe.from || at > starPipe.to))).map(({ at }) => (
        <Roller key={at} at={at} race={race} />
      ))}
    </>
  );
}
