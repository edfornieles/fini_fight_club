import { useMemo, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Quaternion, Vector3, type Object3D } from "three";
import type { Race } from "../../game/rally/race";

// Reach for the moving rim after the idle clip has posed the skeleton.
// Restore the bones before the following mixer update, including unkeyed bones.
export function Grip({
  rig,
  wheel,
  race,
  index,
}: {
  rig: RefObject<Object3D>;
  wheel: RefObject<Object3D>;
  race: Race;
  index: number;
}) {
  const kit = useMemo(
    () => ({
      saved: new Map<Object3D, Quaternion>(),
      aim: new Vector3(),
      v: new Vector3(),
      to: new Vector3(),
      q: new Quaternion(),
      origin: new Vector3(),
    }),
    [],
  );
  useFrame(() => {
    kit.saved.forEach((q, b) => b.quaternion.copy(q));
    kit.saved.clear();
  }, -1);
  useFrame(() => {
    const root = rig.current,
      w = wheel.current;
    if (!root || !w) return;
    const { saved, aim, v, to, q, origin } = kit;
    function turn(b: Object3D, tip: Object3D) {
      const parent = b.parent!;
      parent.worldToLocal(b.getWorldPosition(origin));
      parent.worldToLocal(tip.getWorldPosition(v)).sub(origin).normalize();
      parent.worldToLocal(to.copy(aim)).sub(origin).normalize();
      if (!saved.has(b)) saved.set(b, b.quaternion.clone());
      b.quaternion.premultiply(q.setFromUnitVectors(v, to));
    }
    for (const side of ["L", "R"]) {
      const upper = root.getObjectByName("Fin_Bone_UpperArm_" + side),
        fore = root.getObjectByName("Fin_Bone_ForeArm_" + side),
        hand = root.getObjectByName("Fin_Bone_Hand_" + side);
      if (!upper || !fore || !hand) continue;
      const sign = w.worldToLocal(upper.getWorldPosition(v)).x < 0 ? -1 : 1;
      const cheer = !index && side === "L" ? Math.sin((Math.PI * race.passed) / 0.7) : 0;
      w.localToWorld(aim.set(sign * (0.25 + 0.26 * cheer), 0.04 + 0.52 * cheer, 0.7 * cheer));
      for (let i = 0; i < 3; i++) {
        turn(fore, hand);
        turn(upper, hand);
      }
    }
  });
  return null;
}
