/** Wings that join in. No move turns them by itself, so they rise as the arms do, a little late, and the tips later still. */
import { type Object3D, Quaternion, Vector3 } from "three";

type Joint = { bone: Object3D; rest: Quaternion; /** Straight ahead, as the bone it hangs from sees it. */ ahead: Vector3; upright: Vector3; tip: number };
type Wing = { arm: Object3D; paw: Object3D; side: 1 | -1; joints: Joint[]; insect: boolean; down: Vector3; rest: number; up: number; late: number };
export type Wings = { beat: (d: number, t: number) => void; fold: () => void };
const _a = new Vector3(), _b = new Vector3(), _q = new Quaternion(), _p = new Quaternion();
/** "Fin_Bone_Wings_003_L", or "bone_wing_dragonfly_upperL_03". */
const NAME = /^(?:Fin_Bone_Wings_0*(\d)_([LR])|bone_wing_[a-z]+_(?:upper|lower)([LR])_0*(\d))$/;

/** Finds the wings of a Finiboo standing up straight. Null for the ones with none. */
export function wingsOf(root: Object3D): Wings | null {
  const wings: Wing[] = [];
  for (const k of ["L", "R"] as const) {
    const arm = root.getObjectByName(`Fin_Bone_UpperArm_${k}`), paw = root.getObjectByName(`Fin_Bone_Hand_${k}`), joints: Joint[] = [];
    let insect = false;
    if (!arm || !paw) continue;
    root.updateWorldMatrix(true, true);
    root.getWorldQuaternion(_q);
    root.traverse((bone) => {
      const n = NAME.exec(bone.name), nth = Number(n?.[1] ?? n?.[4]);
      if (!n || (n[2] ?? n[3]) !== k || !(nth === 1 || nth === 3 || nth === 4)) return;
      insect ||= !n[1];
      const own = bone.parent!.getWorldQuaternion(_p).invert();
      joints.push({ bone, rest: bone.quaternion.clone(), ahead: new Vector3(0, 0, 1).applyQuaternion(_q).applyQuaternion(own), upright: new Vector3(0, 1, 0).applyQuaternion(_q).applyQuaternion(own), tip: nth === 1 ? 0 : 1 });
    });
    if (!joints.length) continue;
    const down = new Vector3(0, -1, 0).applyQuaternion(_q).applyQuaternion(arm.parent!.getWorldQuaternion(_p).invert());
    wings.push({ arm, paw, side: k === "L" ? 1 : -1, joints, insect, down, rest: 0.5, up: 0, late: 0 });
  }
  if (!wings.length) return null;
  const turn = (j: Joint, axis: Vector3, by: number) => j.bone.quaternion.premultiply(_q.setFromAxisAngle(axis, by));
  return {
    beat(d, t) {
      for (const w of wings) {
        // How far the arm is from hanging down, however the body is leaning.
        w.paw.getWorldPosition(_a).sub(w.arm.getWorldPosition(_b)).normalize().applyQuaternion(w.arm.parent!.getWorldQuaternion(_p).invert());
        const raised = Math.max(0, _a.angleTo(w.down) - w.rest);
        w.up += (raised - w.up) * Math.min(1, d * 14);
        w.late += (w.up - w.late) * Math.min(1, d * 8);
        const lag = Math.max(-0.5, Math.min(0.5, w.late - w.up));
        for (const j of w.joints) {
          j.bone.quaternion.copy(j.rest);
          if (w.insect) { if (!j.tip) { turn(j, j.upright, w.side * (0.1 + 0.16 * Math.min(1, w.up)) * Math.sin(t * (5 + 16 * Math.min(1, w.up)))); turn(j, j.ahead, w.side * w.up * 0.16); } }
          else turn(j, j.ahead, w.side * (j.tip ? lag * 0.45 : 1.2 * Math.tanh(w.up * 0.6) + Math.sin(t * 1.7) * 0.025));
        }
      }
    },
    fold() { for (const w of wings) for (const j of w.joints) j.bone.quaternion.copy(j.rest); },
  };
}
