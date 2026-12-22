import { beachBall, vinyl } from "./BeachBall";
import { altitude } from "./Kart";
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { courses } from "../../game/rally/course";
import { itemLook } from "../../game/rally/items";
import type { Race } from "../../game/rally/race";

// One dynamic batch for bolts, luminous tails, petals and impact rings.
export function Magic({ race }: { race: Race }) {
  const balls = useRef<T.InstancedMesh>(null);
  const ref = useRef<T.InstancedMesh>(null);
  const temp = useRef({ o: new T.Object3D(), c: new T.Color() });
  useFrame(() => {
    const mesh = ref.current!,
      { o, c } = temp.current;
    let n = 0,
      ballCount = 0;
    const dot = (x: number, y: number, z: number, r: number, color: string, tall = 1, angle = 0) => {
      if (n >= mesh.instanceMatrix.count) return;
      o.position.set(x, y, z);
      o.scale.set(r, tall * r, r);
      o.rotation.set(0, 0, angle);
      o.updateMatrix();
      mesh.setMatrixAt(n, o.matrix);
      mesh.setColorAt(n++, c.set(color));
    };
    for (const car of race.cars) {
      if (car.finishTime || car.roulette) continue;
      if (car.held === "Pearl") {
        const q = courses[race.track].road(car.distance - 1.68, car.lane);
        const h = q.y + altitude(car) + 0.83 + 0.11 * Math.sin(race.elapsed * 6);
        dot(q.x, h, q.z, 0.41, "#84e6ff");
        dot(q.x, h + 0.18, q.z, 0.26, "#efffff");
      }
      if (car.held === "Basket")
        for (let j = 0; j < car.uses; j++) {
          const a = (j * 6.283) / car.uses + race.elapsed * 3;
          const q = courses[race.track].road(car.distance + 1.52 * Math.sin(a), car.lane + 1.52 * Math.cos(a));
          dot(q.x, q.y + altitude(car) + 0.94, q.z, 0.28, "#ff8269");
          dot(q.x, q.y + altitude(car) + 1.21, q.z, 0.12, "#99ee53", 1.5, 0.8);
        }
    }
    for (const s of race.shots) {
      if (s.life <= 0) continue;
      const color = itemLook(s.kind, race.track).color,
        leaf = s.kind === "Maple",
        nut = s.kind === "Acorn" || s.kind === "Oak";
      const p = courses[race.track].road(s.distance, s.lane),
        h = p.y + (nut ? 0.41 : 0.94) + Math.abs(Math.sin(s.life * 11)) * (s.kind === "Ember" ? 0.8 : 0.12);
      if (s.kind === "Fizz") {
        const f = 1 - s.life / 0.78;
        const y = p.y + 0.45 + Math.abs(Math.sin(f * 2 * Math.PI)) * (f < 0.5 ? 3.5 : 1.4);
        dot(p.x, y, p.z, 0.54, color);
        dot(p.x, y + 0.52, p.z, 0.2, "#b6f262", 1.6, 0.83);
        for (let i = 0; i < 6; i++)
          dot(
            p.x + 0.45 * Math.sin(i * 2),
            y + 0.35 + ((f * 4 + i * 0.35) % 1),
            p.z + 0.42 * Math.cos(i * 2),
            0.08,
            "#ffefaa",
          );
        dot(p.x, p.y + 0.075, p.z, 0.52, "#a96756", 0.04);
        continue;
      }
      if (nut && balls.current) {
        o.position.set(p.x, h, p.z);
        o.rotation.set(s.distance * 2, p.yaw, 0.5, "YXZ");
        o.scale.setScalar(0.47);
        o.updateMatrix();
        balls.current.setMatrixAt(ballCount++, o.matrix);
      } else {
        dot(p.x, h, p.z, nut ? 0.47 : 0.32, color, leaf ? 0.35 : 1);
        if (nut) dot(p.x, h + 0.23, p.z, 0.49, "#674128", 0.46);
        else
          for (let j = 0; j < 6; j++) {
            const a = (j * Math.PI) / 3 + s.life * 7;
            dot(
              p.x + 0.37 * Math.cos(a),
              h + 0.34 * Math.sin(a),
              p.z + 0.28 * Math.cos(a),
              0.14,
              j % 2 ? color : "#fff6a3",
              leaf ? 2 : 1.4,
              a - 1.57,
            );
          }
      }
      for (let j = 1; j < 11; j++) {
        const q = courses[race.track].road(s.distance - (leaf && s.life < 1.35 ? -1 : 1) * j * 0.29, s.lane);
        dot(q.x, h - j * 0.015, q.z, 0.24 - j * 0.02, j % 2 ? color : "#fff9d1");
      }
    }
    for (const p of race.pulses) {
      const radius = p.radius * (1 - (p.life / 0.48) ** 2);
      for (let j = 0; j < 48; j++) {
        const a = (j * Math.PI) / 24,
          q = courses[race.track].road(p.distance + radius * Math.cos(a), p.lane + radius * Math.sin(a));
        dot(
          q.x,
          q.y + 0.35 + Math.sin(p.life * 6) * 0.8,
          q.z,
          p.life * 0.42,
          j % 3 ? p.color : "#fffacd",
          2,
          a,
        );
      }
    }
    for (const trap of race.traps) {
      if (trap.kind !== "Peony") continue;
      const p = courses[race.track].road(trap.distance, trap.lane);
      for (let i = 0; i < 9; i++) {
        const a = (i * 2 * Math.PI) / 9 + trap.life * 4;
        dot(p.x + Math.cos(a) * 0.61, p.y + 0.41, p.z + Math.sin(a) * 0.61, 0.43, "#ff4377", 0.56);
      }
      dot(p.x, p.y + 0.54, p.z, 0.4, "#ffdc4e", 1 + 0.35 * Math.sin(trap.life * 18));
    }
    if (balls.current) {
      balls.current.count = ballCount;
      balls.current.instanceMatrix.needsUpdate = true;
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  return (
    <>
      {race.track === "cove" && (
        <instancedMesh ref={balls} args={[beachBall, vinyl, 64]} frustumCulled={false} />
      )}
      <instancedMesh ref={ref} args={[undefined, undefined, 768]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </>
  );
}
