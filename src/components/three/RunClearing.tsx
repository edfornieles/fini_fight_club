import { MeadowLife } from "./MeadowLife";
import { useRef } from "react";
import { OrthographicCamera } from "@react-three/drei";
import { focusY, tilt, battleView } from "./runLayout";
import { useThree, useFrame } from "@react-three/fiber";
import { Group, MathUtils } from "three";

function Pop() {
  const ref = useRef<Group>(null);
  const time = useRef(0);
  useFrame((_, dt) => {
    const group = ref.current!;
    const t = Math.min(1, (time.current += dt * 1.6));
    group.visible = t < 1;
    group.children.forEach((c, i) => {
      const angle = i * 2.4;
      const radius = (1 - (1 - t) ** 3) * (1 + (i % 4) * 0.45);
      c.position.set(
        Math.sin(angle) * radius,
        Math.cos(angle) * radius + 1.5 * t - 2 * t * t,
        Math.sin(i) * t,
      );
      c.scale.setScalar((1 - t) * (0.13 + (i % 3) * 0.06));
      c.rotation.z = angle + t * 5;
    });
  });
  return (
    <group ref={ref} position={[0, 1.5, 1.6]}>
      {Array.from({ length: 10 }, (_, i) => (
        <mesh key={i}>
          <octahedronGeometry />
          <meshBasicMaterial toneMapped={false} color={["#fffceb", "#ffbd25", "#fe6997", "#84fff2"][i % 4]} />
        </mesh>
      ))}
    </group>
  );
}

export function RunClearing({ impact }: { impact: number }) {
  const { width, height } = useThree((s) => s.size);
  return (
    <>
      <OrthographicCamera
        makeDefault
        zoom={battleView(width, height).zoom}
        position={[0, focusY + 32 * Math.sin(tilt), 32 * Math.cos(tilt)]}
        rotation={[-tilt, 0, 0]}
      />
      <color attach="background" args={["#92dcf0"]} />
      <fog attach="fog" args={["#f9f7ce", 40, 56]} />
      {/* Low, overlapping hill silhouettes leave the centre clear. */}
      {[-10, -4, 3, 10].map((x, i) => (
        <mesh key={x} position={[x, -1, -14 + (i % 2) * 2]} scale={[6, i % 2 ? 2.3 : 3.15, 3]}>
          <sphereGeometry args={[1, 32, 12]} />
          <meshBasicMaterial color={i % 2 ? "#70b774" : "#48aa95"} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[0, -0.42, -9.4]} scale={[14, 1.12, 3.2]}>
        <sphereGeometry args={[1, 48, 16]} />
        <meshBasicMaterial color="#99ce61" toneMapped={false} />
      </mesh>
      {/* Soft foliage at the horizon, well behind the playable area. */}
      {[-9, -8, -7.3, -5.9, 6.5, 7.5, 8.1, 9].map((x, i) => (
        <mesh key={x} position={[x, 0.2, -8 - (i % 3)]} scale={[1.3, 0.85 + (i % 3) * 0.57, 1.55]}>
          <sphereGeometry args={[1, 24, 14]} />
          <meshBasicMaterial toneMapped={false} color={["#66ac53", "#55a362", "#338a6c"][i % 3]} />
        </mesh>
      ))}
      <hemisphereLight args={["#fff8ef", "#e4ebcd", 1.8]} />
      <directionalLight position={[-4, 7, 5]} intensity={2.1} />
      <directionalLight position={[3, 4, -5]} intensity={1.35} color="#fff5ca" />
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.012, 23]}>
        <planeGeometry args={[100, 68]} />
        <meshBasicMaterial color="#a6d559" toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.006} scale={[10, 6.4, 1]}>
        <circleGeometry args={[1, 80]} />
        <meshBasicMaterial color="#d7e983" toneMapped={false} />
      </mesh>
      <MeadowLife />
      {impact > 0 && <Pop key={impact} />}
    </>
  );
}

type Position = [number, number, number];
export function Summon({ star, home, target }: { star: boolean; home: Position; target: Position | null }) {
  const ref = useRef<Group>(null);
  const wing = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const dest = target ?? home;
    const p = ref.current!.position;
    p.x = MathUtils.damp(p.x, dest[0], 10, dt);
    p.z = MathUtils.damp(p.z, dest[2], 10, dt);
    p.y = 1 + 0.15 * Math.sin(6 * t);
    ref.current!.rotation.z = 0.14 * Math.sin(t * 3);
    if (wing.current) wing.current.scale.x = 0.8 + 0.3 * Math.sin(t * 32);
  });
  return (
    <group ref={ref} position={home}>
      {star ? (
        Array.from({ length: 5 }, (_, i) => (
          <group key={i} rotation-z={(i * Math.PI * 2) / 5}>
            <mesh position-y={0.34}>
              <coneGeometry args={[0.41, 0.8, 5]} />
              <meshStandardMaterial color="#ffd037" emissive="#ffae22" emissiveIntensity={0.4} />
            </mesh>
          </group>
        ))
      ) : (
        <>
          <group ref={wing}>
            {[-1, 1].map((k) => (
              <mesh
                key={k}
                scale={[0.24, 0.42, 0.12]}
                position={[k * 0.28, 0.46, -0.15]}
                rotation-z={-k * 0.6}
              >
                <sphereGeometry />
                <meshStandardMaterial color="#c8fcff" />
              </mesh>
            ))}
          </group>
          <mesh rotation-x={Math.PI / 2}>
            <torusGeometry args={[0.446, 0.076, 8, 32]} />
            <meshStandardMaterial color="#58351c" />
          </mesh>
        </>
      )}
      <mesh>
        <sphereGeometry args={[0.47, 20, 16]} />
        <meshStandardMaterial color="#ffc424" />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * 0.16, 0.08, 0.44]}>
          <sphereGeometry args={[0.059]} />
          <meshBasicMaterial color="#31223a" />
        </mesh>
      ))}
    </group>
  );
}
