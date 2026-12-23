import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import type { Group } from "three";
import { ghostAt, type Trace } from "../../game/rally/career";
import { courses, slope } from "../../game/rally/course";
import type { Race } from "../../game/rally/race";

export function Ghost({ race, trace }: { race: Race; trace: Trace }) {
  const ref = useRef<Group>(null);
  useFrame(() => {
    const g = ref.current!,
      sample = ghostAt(trace, race.elapsed);
    if (!sample) {
      g.visible = false;
      return;
    }
    const gap = sample.distance - race.cars[0].distance;
    g.visible = gap > 1.6 && gap < 80;
    const p = courses[race.track].road(sample.distance, sample.lane);
    g.position.set(p.x, p.y + sample.height, p.z);
    g.rotation.set(0, p.yaw, p.pitch ? 0 : slope(p.x), "ZXY");
    if (p.pitch) g.rotateX(-p.pitch);
    g.rotateZ(p.roll);
  });
  const material = <meshBasicMaterial color="#96ffff" transparent opacity={0.43} depthWrite={false} />;
  return (
    <group ref={ref}>
      <RoundedBox position-y={0.49} args={[1.6, 0.68, 2.15]} radius={0.22}>
        {material}
      </RoundedBox>
      <mesh position-y={1.34}>
        <sphereGeometry args={[0.55]} />
        {material}
      </mesh>
      {[-1, 1].map((n) => (
        <group key={n}>
          <mesh position={[0.34 * n, 1.85, 0]}>
            <sphereGeometry args={[0.17]} />
            {material}
          </mesh>
          {[-1, 1].map((m) => (
            <mesh key={m} rotation-z={1.57} position={[0.77 * n, 0.35, 0.68 * m]}>
              <cylinderGeometry args={[0.34, 0.34, 0.43, 16]} />
              {material}
            </mesh>
          ))}
        </group>
      ))}
      <mesh position-y={2.36} rotation-z={Math.PI}>
        <coneGeometry args={[0.18, 0.3, 5]} />
        <meshBasicMaterial color="#77ffff" />
      </mesh>
    </group>
  );
}
