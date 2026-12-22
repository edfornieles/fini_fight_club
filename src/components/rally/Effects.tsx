import { driftTier, driftColors } from "../../game/rally/handling";
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Object3D, type InstancedMesh, Color } from "three";
import { courses } from "../../game/rally/course";
import type { Race } from "../../game/rally/race";

// Leave sparks in world space so that they trail around corners.
export function Effects({ race }: { race: Race }) {
  const mesh = useRef<InstancedMesh>(null);
  const state = useRef({
    next: 0,
    t: 0,
    last: 0,
    o: new Object3D(),
    color: new Color(),
    bits: Array.from({ length: 68 }, () => ({
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      t: 0,
      color: "",
      size: 0,
    })),
  });
  useFrame(() => {
    const m = mesh.current!,
      s = state.current,
      car = race.cars[0],
      dt = race.elapsed - s.t;
    if (dt < 0) {
      s.last = 0;
      for (const b of s.bits) b.t = 0;
    }
    s.t = race.elapsed;
    const p = courses[race.track].road(car.distance - 1.05, car.lane);
    const burst = race.event !== s.last;
    s.last = race.event;
    const dust = Math.abs(car.lane) > 5.65;
    const emit =
      car.air || car.finishTime || dt <= 0 ? 0 : burst ? 24 : race.boost || race.drifting || dust ? 4 : 0;
    for (let i = 0; i < emit; i++) {
      const b = s.bits[s.next++ % s.bits.length],
        side = i % 2 ? 1 : -1,
        random = Math.random;
      b.x = p.x - p.dz * side * 0.8;
      b.z = p.z + p.dx * side * 0.8;
      b.y = p.y + (burst ? 0.6 : 0.2);
      b.vx = random() * 4 - 2;
      b.vz = random() * 4 - 2;
      b.vy = burst ? random() * 7 : random() * 2;
      b.t = burst ? 0.54 : 0.24;
      b.size = dust ? 0.17 : burst ? 0.115 : 0.062;
      b.color =
        car.roulette > 0.45
          ? ["#fff599", "#75ffff", "#fe83ed"][i % 3]
          : dust
            ? "#ffdda3"
            : i % 3 === 0
              ? "#ffffff"
              : race.boost
                ? "#68ffff"
                : driftColors[driftTier(race.charge)];
    }
    let n = 0;
    for (const b of s.bits) {
      if ((b.t -= dt) <= 0) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.vy -= 9 * dt;
      s.o.position.set(b.x, b.y, b.z);
      s.o.scale.setScalar(b.size * Math.min(1, b.t * 7));
      s.o.rotation.set(b.t * 14, b.z, 0);
      s.o.updateMatrix();
      m.setMatrixAt(n, s.o.matrix);
      m.setColorAt(n++, s.color.set(b.color));
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, 68]} frustumCulled={false}>
      <octahedronGeometry />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}
