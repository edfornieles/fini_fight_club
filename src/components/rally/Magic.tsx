import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { road } from "../../game/rally/course";
import { items } from "../../game/rally/items";
import type { Race } from "../../game/rally/race";

// One dynamic batch for bolts, luminous tails, petals and impact rings.
export function Magic({ race }: { race: Race }) {
  const ref = useRef<T.InstancedMesh>(null);
  const temp = useRef({ o: new T.Object3D(), c: new T.Color() });
  useFrame(() => {
    const mesh = ref.current!,
      { o, c } = temp.current;
    let n = 0;
    const dot = (x: number, y: number, z: number, r: number, color: string, tall = 1, angle = 0) => {
      if (n >= mesh.instanceMatrix.count) return;
      o.position.set(x, y, z);
      o.scale.set(r, tall * r, r);
      o.rotation.set(0, 0, angle);
      o.updateMatrix();
      mesh.setMatrixAt(n, o.matrix);
      mesh.setColorAt(n++, c.set(color));
    };
    for (const s of race.shots) {
      if (s.life <= 0) continue;
      const color = items[s.kind][3],
        leaf = s.kind === "Maple",
        nut = s.kind === "Acorn" || s.kind === "Oak";
      const p = road(s.distance, s.lane),
        h = p.y + (nut ? 0.41 : 0.94) + Math.abs(Math.sin(s.life * 11)) * (s.kind === "Ember" ? 0.8 : 0.12);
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
      for (let j = 1; j < 11; j++) {
        const q = road(s.distance - (leaf && s.life < 1.35 ? -1 : 1) * j * 0.29, s.lane);
        dot(q.x, h - j * 0.015, q.z, 0.24 - j * 0.02, j % 2 ? color : "#fff9d1");
      }
    }
    for (const p of race.pulses) {
      const radius = p.radius * (1 - (p.life / 0.48) ** 2);
      for (let j = 0; j < 48; j++) {
        const a = (j * Math.PI) / 24,
          q = road(p.distance + radius * Math.cos(a), p.lane + radius * Math.sin(a));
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
      const p = road(trap.distance, trap.lane);
      for (let i = 0; i < 9; i++) {
        const a = (i * 2 * Math.PI) / 9 + trap.life * 4;
        dot(p.x + Math.cos(a) * 0.61, p.y + 0.41, p.z + Math.sin(a) * 0.61, 0.43, "#ff4377", 0.56);
      }
      dot(p.x, p.y + 0.54, p.z, 0.4, "#ffdc4e", 1 + 0.35 * Math.sin(trap.life * 18));
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, 768]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 1]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}
