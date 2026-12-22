import { useMemo, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { MathUtils, Quaternion, Vector3, type Object3D } from "three";
import { BOW, BOW_AT, FIRE_AT, LAND_AT, MEGA_WIND, SHOT, type Gesture } from "../../game/dojo/beats";

/** [out to the side, up, forward] in the Fini's own frame. */
type ArmDir = [number, number, number];

/** Where the body wants to be right now. Springs carry it there. */
export type PoseGoal = {
  lean: number; twist: number; roll: number; squash: number; push: number; lift: number;
  /** One foot ahead of the other, taking the weight of a throw or a hit. */
  stance: number; look: number;
  arms: number; left: ArmDir; right: ArmDir;
};
const rest = (): PoseGoal => ({ lean: 0, twist: 0, roll: 0, squash: 0, push: 0, lift: 0, stance: 0, look: 0, arms: 0, left: [0.5, -0.8, 0], right: [0.5, -0.8, 0] });
const arms = (g: PoseGoal, amount: number, left: ArmDir, right = left) => { if (amount >= g.arms) { g.arms = amount; g.left = left; g.right = right; } };

/** Throwing: gather the weight back, let go through the whole body, recover. */
function throwPose(g: PoseGoal, gesture: Gesture, a: number, mega: boolean) {
  if (mega && a < 0 && a > -MEGA_WIND) {
    // Powering up: crouch, then swell and tremble with it.
    const crouch = a < 0.35 - MEGA_WIND;
    g.squash += crouch ? 0.2 : -0.1 + 0.05 * Math.sin(a * 60); g.lean += crouch ? 0.22 : -0.16; g.roll += crouch ? 0 : 0.05 * Math.sin(a * 47); g.lift += crouch ? 0 : 0.1;
    arms(g, 1, crouch ? [0.35, -0.6, 0.4] : [0.9, 0.75, 0.1]);
    return;
  }
  if (a < 0 || a > SHOT) return;
  const gather = a < FIRE_AT - 0.07, letGo = !gather && a < FIRE_AT + 0.26;
  if (!gather && !letGo) return;
  if (gesture === "head") {
    // A deep breath in, then the whole head and chest go forward.
    g.lean += gather ? -0.4 : 0.26; g.look += gather ? -0.22 : 0.05; g.squash += gather ? -0.1 : 0.08;
    arms(g, 1, gather ? [0.8, 0.1, -0.35] : [0.6, -0.35, -0.8]);
  } else if (gesture === "push") {
    // Two-handed push from the hip.
    g.lean += gather ? -0.24 : 0.34; g.twist += gather ? 0.34 : -0.08; g.squash += gather ? 0.13 : -0.07;
    arms(g, 1, gather ? [0.45, -0.35, -0.6] : [-0.12, 0.16, 1]);
  } else {
    // One arm sweeps round from behind, the other balances.
    g.lean += gather ? -0.1 : 0.24; g.twist += gather ? -0.72 : 0.5; g.roll += gather ? -0.13 : 0.1; g.squash += gather ? 0.08 : -0.06;
    arms(g, 1, gather ? [0.5, 0.1, 0.7] : [0.8, 0.1, -0.5], gather ? [0.9, 0.3, -0.7] : [-0.25, 0.3, 1]);
  }
  g.push += gather ? -0.13 : 0.2;
  g.stance += gather ? -0.25 : 0.6;
}

/** Taking a shot: see it coming, brace, get rocked, shake it off. */
function takePose(g: PoseGoal, a: number, damage: number, flip: number, power: number) {
  if (a > FIRE_AT - 0.04 && a < LAND_AT) {
    g.lean -= 0.14; g.squash += 0.12; g.stance -= 0.45; g.twist += 0.22 * flip; g.push -= 0.04;
    arms(g, 0.9, [-0.15, 0.65, 0.75]);
  } else if (a >= LAND_AT && a < LAND_AT + 0.15) {
    const hard = (damage ? 1 : 0.35) * power;
    g.lean -= 0.75 * hard; g.twist -= 0.7 * flip * hard; g.roll += 0.3 * flip * hard; g.push -= 0.42 * hard; g.squash += 0.16; g.stance -= 0.6;
    if (damage) { g.lift += 0.12; arms(g, 0.8, [0.9, 0.35, 0.4]); } else arms(g, 0.9, [-0.15, 0.65, 0.75]);
  } else if (damage && a >= LAND_AT + 0.15 && a < LAND_AT + 0.62) {
    g.look += 0.05; g.twist += 0.16 * Math.sin((a - LAND_AT) * 24);
    g.lean += 0.08;
  }
}

export type FiniMotion = {
  /** Seconds into the beat. */
  t: number; gesture: Gesture; acts: { at: number; mega?: boolean }[]; takes: { at: number; n: number; damage: number; mega?: boolean }[];
  /** Showing off an entrance move that throws nothing. */
  flourish: boolean;
  bowing: boolean; ready: boolean; dizzy: boolean; still: boolean; walk: number; stride: number; seed: number;
};
export const newMotion = (seed: number): FiniMotion => ({ t: 0, gesture: "push", acts: [], takes: [], flourish: false, bowing: false, ready: false, dizzy: false, still: true, walk: 0, stride: 0, seed });

function goalFor(m: FiniMotion, time: number): PoseGoal {
  const g = rest();
  if (m.still) return g;
  const n = time + m.seed * 1.7;
  if (m.dizzy) { g.roll = 0.16 * Math.sin(n * 2.1); g.lean = 0.1 + 0.1 * Math.cos(n * 2.1); g.twist = 0.1 * Math.sin(n * 1.3); }
  else {
    // Never quite still: breathing, shifting weight, light on the feet.
    g.squash = 0.016 * Math.sin(n * 2.5); g.roll = 0.045 * Math.sin(n * 1.15); g.twist = 0.07 * Math.sin(n * 0.83) ; g.look = 0.04 * Math.sin(n * 0.6);
    if (m.ready) { g.squash += 0.026 * Math.sin(n * 5.2); g.lean = 0.05; g.stance = 0.16; }
  }
  if (m.walk > 0.05) { g.lean += 0.13 * m.walk; g.twist += 0.2 * Math.sin(m.stride) * m.walk; g.roll += 0.11 * Math.sin(m.stride + 0.5) * m.walk; }
  for (const s of m.acts) throwPose(g, m.gesture, m.t - s.at, !!s.mega);
  for (const h of m.takes) takePose(g, m.t - h.at, h.damage, h.n % 2 ? -1 : 1, h.mega ? 1.35 : 1);
  if (m.flourish && m.t < 0.85) {
    const wind = m.t < 0.24;
    g.squash += wind ? 0.16 : -0.1; g.lean += wind ? 0.16 : -0.12; g.lift += wind ? 0 : m.t < 0.5 ? 0.2 : 0;
    arms(g, 1, wind ? [0.4, -0.7, -0.4] : [0.55, 1, 0.25]);
  }
  if (m.bowing && m.t > BOW_AT && m.t < BOW_AT + BOW - 0.3) { g.lean = 0.95; g.look = 0.2; g.squash = 0.03; g.twist = 0; g.roll = 0; arms(g, 0.8, [0.35, -0.8, -0.35]); }
  return g;
}

/** A spring with its own weight: heavy parts lag, then settle past the mark. */
class Spring {
  x = 0; v = 0;
  constructor(private hz: number, private damping: number) {}
  to(goal: number, dt: number) {
    const w = this.hz * Math.PI * 2, steps = Math.max(1, Math.ceil(dt * 120)), h = dt / steps;
    for (let i = 0; i < steps; i++) { this.v += (w * w * (goal - this.x) - 2 * this.damping * w * this.v) * h; this.x += this.v * h; }
    return this.x;
  }
}

type Saved = Map<Object3D, Quaternion>;

/**
 * Whole-body acting on top of whatever clip is playing. The clip library has
 * no usable aim, brace or straight walk, so those are posed on the rig.
 * Mount `FiniPoseReset` before the model and `FiniPose` after it: the reset
 * undoes last frame's turn before the clip plays, so it never adds up.
 */
export function FiniPoseReset({ saved }: { saved: Saved }) {
  useFrame(() => {
    saved.forEach((q, bone) => bone.quaternion.copy(q));
    saved.clear();
  });
  return null;
}

export function FiniPose({ rig, body, motion, saved }: {
  rig: MutableRefObject<Object3D | null>; body: MutableRefObject<Object3D | null>; motion: MutableRefObject<FiniMotion>; saved: Saved;
}) {
  const s = useMemo(() => ({
    lean: new Spring(2.7, 0.5), twist: new Spring(2.5, 0.5), roll: new Spring(2, 0.45), squash: new Spring(3.6, 0.38), push: new Spring(2.8, 0.62), lift: new Spring(3.4, 0.6), stance: new Spring(3, 0.7),
    // The big head trails the chest and swings a little past it.
    headLean: new Spring(1.9, 0.36), headTwist: new Spring(1.8, 0.4), headRoll: new Spring(1.6, 0.35), look: new Spring(2, 0.5),
    arms: new Spring(3.6, 0.75),
    // Forearms trail the upper arms, so throws whip instead of pointing.
    upper: Array.from({ length: 6 }, () => new Spring(3.8, 0.55)), fore: Array.from({ length: 6 }, () => new Spring(2.9, 0.45)),
  }), []);
  const v = useMemo(() => ({ a: new Vector3(), b: new Vector3(), up: new Vector3(0, 1, 0), side: new Vector3(), fwd: new Vector3(), q: new Quaternion(), w: new Quaternion(), p: new Quaternion(), one: new Quaternion() }), []);

  useFrame(({ clock }, raw) => {
    const root = rig.current, b = body.current, m = motion.current;
    if (!root || !b) return;
    const dt = Math.min(raw, 0.05), g = goalFor(m, clock.elapsedTime);
    const lean = s.lean.to(g.lean, dt), twist = s.twist.to(g.twist, dt), roll = s.roll.to(g.roll, dt), stance = s.stance.to(g.stance, dt);
    const squash = MathUtils.clamp(s.squash.to(g.squash, dt), -0.2, 0.25);
    const hLean = s.headLean.to(lean, dt) - lean, hTwist = s.headTwist.to(twist, dt) - twist, hRoll = s.headRoll.to(roll, dt) - roll;
    const look = s.look.to(g.look, dt), arm = MathUtils.clamp(s.arms.to(g.arms, dt), 0, 1);

    // A little of the lean comes from the ankles; the spine does the rest.
    b.position.set(0, Math.max(0, s.lift.to(g.lift, dt)) + Math.abs(Math.sin(m.stride)) * 0.055 * m.walk, s.push.to(g.push, dt));
    b.rotation.set(lean * 0.16, 0, roll * 0.3);
    b.scale.set(1 + squash * 0.55, 1 - squash, 1 + squash * 0.55);

    root.updateWorldMatrix(true, true);
    root.getWorldQuaternion(v.w);
    v.fwd.set(0, 0, 1).applyQuaternion(v.w); v.side.set(1, 0, 0).applyQuaternion(v.w); v.up.set(0, 1, 0).applyQuaternion(v.w);
    const turn = (name: string, q: Quaternion) => {
      const bone = root.getObjectByName(name);
      if (!bone?.parent) return;
      if (!saved.has(bone)) saved.set(bone, bone.quaternion.clone());
      bone.getWorldQuaternion(v.w).premultiply(q);
      bone.quaternion.copy(bone.parent.getWorldQuaternion(v.p).invert().multiply(v.w));
      bone.updateWorldMatrix(false, true);
    };
    const bend = (name: string, x: number, y: number, z: number) => {
      turn(name, v.q.setFromAxisAngle(v.side, x)); turn(name, v.q.setFromAxisAngle(v.up, y)); turn(name, v.q.setFromAxisAngle(v.fwd, z));
    };
    bend("Fin_Bone_Spine001", lean * 0.4, twist * 0.45, roll * 0.35);
    bend("Fin_Bone_Spine002", lean * 0.34, twist * 0.45, roll * 0.35);
    bend("Fin_Bone_Head", hLean * 0.8 + look, hTwist * 0.8 - twist * 0.35, hRoll * 0.8);

    const step = Math.sin(m.stride) * 0.72 * m.walk;
    turn("Fin_Bone_Thigh_L", v.q.setFromAxisAngle(v.side, step - stance * 0.5));
    turn("Fin_Bone_Thigh_R", v.q.setFromAxisAngle(v.side, -step + stance * 0.5));

    ["L", "R"].forEach((k, i) => {
      const goal = i ? g.right : g.left, out = i ? -1 : 1;
      const dir = (set: Spring[], to: Vector3) => {
        const [x, y, z] = [0, 1, 2].map((n) => set[i * 3 + n].to(goal[n], dt));
        return to.copy(v.side).multiplyScalar(x * out).addScaledVector(v.up, y).addScaledVector(v.fwd, z).normalize();
      };
      const reach = (from: string, tip: string, set: Spring[]) => {
        const upper = root.getObjectByName(from), hand = root.getObjectByName(tip);
        dir(set, v.b);
        if (!upper || !hand || arm < 0.01) return;
        const now = hand.getWorldPosition(new Vector3()).sub(upper.getWorldPosition(v.a)).normalize();
        turn(from, v.q.slerpQuaternions(v.one, new Quaternion().setFromUnitVectors(now, v.b), arm));
      };
      // Loose arm swing while walking and as the chest turns.
      turn(`Fin_Bone_UpperArm_${k}`, v.q.setFromAxisAngle(v.side, (-step * 0.8 * out - lean * 0.25 + hLean * 0.5) * (1 - arm)));
      reach(`Fin_Bone_UpperArm_${k}`, `Fin_Bone_ForeArm_${k}`, s.upper);
      reach(`Fin_Bone_ForeArm_${k}`, `Fin_Bone_Hand_${k}`, s.fore);
    });
  });
  return null;
}
