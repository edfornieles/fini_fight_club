/** One living Fini: it breathes, blinks, looks at things, squashes when it lands and plays its moves. */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { type ThreeElements, useFrame } from "@react-three/fiber";
import { AnimationMixer, Euler, type Group, LoopOnce, LoopRepeat, type Object3D, Quaternion, Vector3 } from "three";
import { MOOD_CLIP } from "./clips";
import { bring } from "./coming";
import { cheekSpots } from "./faces";
import { type FaceName, fit, measure, move, wear } from "./models";
import type { Mood } from "./native";
import { dress, type Dressed, type Pose, POSES } from "./props";

export type ActorApi = {
  /** Plays a move once, then goes back to its mood. Resolves when it ends. */
  act: (clip: string, speed?: number, /** Only the first so many seconds of it. */ secs?: number) => Promise<void>;
  /** In the middle of a move. */
  acting: () => boolean;
  /** A push: above 0 stretches, below 0 squashes. */
  boing: (push: number) => void;
  /** Wears a face for a while, or until told otherwise (0). null goes back to its mood. */
  face: (f: FaceName | null, ms?: number) => void;
  /** What your hand does to its face, over whatever the weather is doing to it. */
  touched: (f: FaceName, ms: number) => void;
  /** Leans its head into something, in the world, until told otherwise (null). */
  lean: (into: Vector3 | null) => void;
  /** Holds the nearest paw out to something, in the world, until told otherwise (null). */
  reach: (to: Vector3 | null) => void;
  /** Squirms, and gets over it. */
  wriggle: (much: number) => void;
  /** Where to look, in the world. null looks ahead. */
  look: (at: Vector3 | null) => void;
  /** The middle of its face, in the world. */
  mouth: (out: Vector3) => Vector3;
  top: (out: Vector3) => Vector3;
  /** A paw, in the world. False until the Fini has loaded. */
  paw: (side: "L" | "R", out: Vector3) => boolean;
  /** Where a tear leaves its face, in the world. False until the Fini has loaded. */
  cheek: (side: "L" | "R", out: Vector3) => boolean;
  /** How big it is drawn: moves are made for a Fini of size 1. */
  size: () => number;
  /** Half its width standing still, hats and wings and all. */
  half: () => number;
  /** The very top of it this moment, wherever its move has taken its head. */
  crown: () => number;
  /** Takes off what it is wearing for the moment, because it has it in its paws. */
  bare: (off: boolean) => void;
};
/** The move being played, from the last frame to this one, in seconds: so splashes land exactly when feet do. */
export type OnMove = (clip: string, from: number, to: number) => void;

/** Faces with nothing to blink. */
const SHUT = new Set<FaceName>(["love", "munch", "asleep", "smug", "laugh", "thrilled", "wow", "wince", "welling", "crying", "sobbing"]);
const _q = new Quaternion(), _p = new Quaternion(), _e = new Euler(), _v = new Vector3(), _w = new Vector3(), _u = new Vector3(), _i = new Quaternion();

export const Actor = forwardRef<ActorApi, Omit<ThreeElements["group"], "ref" | "id"> & { fini: number; mood?: Mood; onReady?: () => void; lively?: boolean; /** How it stands, when the place matters more than the mood. */ stance?: string; onMove?: OnMove; /** What it is holding or hiding under, and how it feels about it. */ pose?: Pose; /** Its team's colours, for the scarf. */ team?: readonly string[] }>(
  function Actor({ fini, mood = "happy", onReady, lively = true, stance, onMove, pose, team, ...group }, api) {
    const holder = useRef<Group>(null), body = useRef<Group>(null);
    const [root, setRoot] = useState<Object3D | null>(null);
    const mixer = useMemo(() => (root ? new AnimationMixer(root) : null), [root]);
    const st = useRef({
      stretch: 0, speed: 0, face: null as FaceName | null, faceUntil: 0, worn: "", blinkAt: 1.5 + Math.random() * 3, look: null as Vector3 | null,
      yaw: 0, pitch: 0, height: 1.6, half: 0.8, above: 0.9, scale: 1, busy: 0, neck: null as Object3D | null, neckWas: new Quaternion(), turned: false, t: 0,
      paws: {} as Partial<Record<"L" | "R", Object3D>>, now: null as null | { clip: string; action: ReturnType<AnimationMixer["clipAction"]>; at: number },
      hand: null as FaceName | null, handUntil: 0, lean: null as Vector3 | null, roll: 0, wriggle: 0,
      reach: null as Vector3 | null, to: new Vector3(), side: "R" as "L" | "R", out: 0, arms: {} as Partial<Record<"L" | "R", Object3D>>, armWas: new Quaternion(), armed: null as Object3D | null,
      cheeks: null as ReturnType<typeof cheekSpots>, due: null as Promise<unknown> | null, ends: 0, done: null as null | (() => void),
    }).current;
    const idleName = useRef("");
    const idle = useRef<ReturnType<AnimationMixer["clipAction"]> | null>(null);

    useEffect(() => {
      setRoot(null);
      return bring(fini, setRoot); // the scene stays without it until then
    }, [fini]);

    // Its mood decides how it stands.
    useEffect(() => {
      if (!mixer || !root) return;
      let live = true;
      const stands = stance ?? (pose ? POSES[pose].clip : MOOD_CLIP[mood]);
      void Promise.all([move(stands), st.due]).then(([clip]) => { // a move asked for at the same time goes first, or it would be seen standing the new way for a moment
        if (!live) return;
        const next = mixer.clipAction(clip), first = !idle.current;
        next.reset().setLoop(LoopRepeat, Infinity).setEffectiveWeight(1).play();
        if (idle.current && idle.current !== next) idle.current.crossFadeTo(next, 0.45, false);
        idle.current = next;
        idleName.current = stands;
        if (st.done) next.fadeOut(0); // mid-move: it comes in when the move ends
        else st.now = { clip: stands, action: next, at: 0 };
        if (!first) return;
        mixer.update(0.01);
        const box = measure(root);
        st.scale = fit(box);
        st.height = (box.max.y - Math.max(0, box.min.y)) * st.scale;
        st.half = Math.max(box.max.x, -box.min.x) * st.scale;
        st.neck = root.getObjectByName("Fin_Bone_Neck") ?? null;
        st.above = Math.max(0.2, box.max.y - (st.neck ? st.neck.getWorldPosition(_v).y : 0.6)); // measured before it is scaled to fit
        st.paws = { L: root.getObjectByName("Fin_Bone_Hand_L"), R: root.getObjectByName("Fin_Bone_Hand_R") };
        st.cheeks = cheekSpots(root);
        st.arms = { L: root.getObjectByName("Fin_Bone_UpperArm_L"), R: root.getObjectByName("Fin_Bone_UpperArm_R") };
        root.visible = true;
        onReady?.();
      }, () => {});
      return () => { live = false; };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mixer, root, mood, stance, pose]);
    const things = useRef<Dressed | null>(null);
    useEffect(() => {
      if (!root || !pose) return;
      const d = (things.current = dress(root, pose, team));
      return () => { things.current = null; d.off(); };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [root, pose, team?.join()]);
    useEffect(() => () => { mixer?.stopAllAction(); idle.current = null; st.now = null; st.done?.(); st.done = null; }, [mixer, st]);

    useImperativeHandle(api, () => ({
      acting: () => !!st.done,
      async act(name, speed = 1, secs = Infinity) {
        if (!mixer) return;
        const mine = ++st.busy, clip = await (st.due = move(name).catch(() => null));
        if (!clip || mine !== st.busy) return;
        const a = mixer.clipAction(clip);
        a.reset().setLoop(LoopOnce, 1).setEffectiveTimeScale(speed).setEffectiveWeight(1).fadeIn(0.18).play();
        a.clampWhenFinished = true;
        idle.current?.fadeOut(0.18);
        st.done?.();
        st.now = { clip: name, action: a, at: 0 };
        st.ends = st.t + Math.max(0.1, Math.min(secs, clip.duration) / speed - 0.3); // the scene's own clock, so a stutter never cuts a move short
        await new Promise<void>((r) => { st.done = r; });
        if (st.now?.action !== a) a.fadeOut(0.35); // unless the same move was asked for again
      },
      bare(off) { if (things.current) things.current.things.visible = !off; },
      boing(push) { st.speed += push * 9; },
      face(f, ms = 0) { st.face = f; st.faceUntil = ms ? st.t + ms / 1000 : Infinity; },
      touched(f, ms) { st.hand = f; st.handUntil = st.t + ms / 1000; },
      lean(into) { st.lean = into?.clone() ?? null; },
      wriggle(much) { st.wriggle = Math.min(1.4, st.wriggle + much); },
      reach(to) {
        if (to && !st.reach && st.out < 0.05 && st.paws.L && st.paws.R) st.side = st.paws.L.getWorldPosition(_v).distanceTo(to) < st.paws.R.getWorldPosition(_w).distanceTo(to) ? "L" : "R";
        st.reach = to ? (st.reach ?? new Vector3()).copy(to) : null;
        if (to) st.to.copy(to);
      },
      look(at) { st.look = at; },
      mouth(out) {
        holder.current!.getWorldPosition(out);
        const s = holder.current!.getWorldScale(_w).y;
        out.y += Math.min(st.height * 0.48, 0.8) * s;
        out.z += 0.5 * s;
        return out;
      },
      paw(side, out) {
        const b = st.paws[side];
        if (b) b.getWorldPosition(out);
        return !!b;
      },
      cheek(side, out) { st.cheeks?.(side, out); return !!st.cheeks; },
      size: () => st.scale,
      half: () => st.half,
      crown: () => (st.neck ? st.neck.getWorldPosition(_v).y : 0) + st.above * st.scale,
      top(out) {
        holder.current!.getWorldPosition(out);
        out.y += st.height * holder.current!.getWorldScale(_w).y;
        return out;
      },
    }), [mixer, st]);

    useFrame((_, dt) => {
      if (!root || !mixer || !body.current) return;
      const d = Math.min(dt, 0.05);
      st.t += d;
      if (st.done && st.t >= st.ends) {
        st.done();
        st.done = null;
        if (idle.current) {
          idle.current.reset().fadeIn(0.35).play();
          st.now = { clip: idleName.current, action: idle.current, at: 0 };
        }
      }
      if (st.armed) { st.armed.quaternion.copy(st.armWas); st.armed = null; }
      if (st.neck && st.turned) st.neck.quaternion.copy(st.neckWas); // not every move sets the neck, and turning it twice would wring it
      mixer.update(d);
      if (st.now) {
        const { clip, action, at } = st.now;
        st.now.at = action.time;
        onMove?.(clip, at, action.time);
      }

      // A soft spring: volume stays the same, so tall means thin.
      st.speed += (-st.stretch * 210 - st.speed * 11) * d;
      st.stretch = Math.max(-0.4, Math.min(0.4, st.stretch + st.speed * d));
      const s = st.scale;
      body.current.scale.set(s * (1 - st.stretch * 0.55), s * (1 + st.stretch), s * (1 - st.stretch * 0.55));

      // Squirming is all in the hips.
      st.wriggle *= 1 - Math.min(1, d * 2.2);
      body.current.rotation.z = Math.sin(st.t * 21) * 0.085 * st.wriggle;
      body.current.rotation.y = Math.sin(st.t * 14) * 0.13 * st.wriggle;

      // An arm held out to you, over whatever move it is in.
      st.out += ((st.reach ? 1 : 0) - st.out) * Math.min(1, d * (st.reach ? 5 : 7));
      const arm = st.arms[st.side], paw = st.paws[st.side];
      if (st.out > 0.01 && arm?.parent && paw) {
        arm.updateWorldMatrix(true, true);
        const from = arm.getWorldPosition(_v), was = paw.getWorldPosition(_w).sub(from).normalize();
        _q.setFromUnitVectors(was, _u.copy(st.to).sub(from).normalize());
        _q.slerp(_i, 1 - st.out);
        st.armWas.copy(arm.quaternion);
        st.armed = arm;
        arm.parent.getWorldQuaternion(_p);
        arm.quaternion.premultiply(_p.clone().invert().multiply(_q).multiply(_p));
      }

      // Turn the head towards whatever it is watching.
      let yaw = 0, pitch = 0;
      if (st.look && holder.current) {
        holder.current.worldToLocal(_v.copy(st.look));
        _v.y -= st.height * 0.55;
        yaw = Math.max(-0.6, Math.min(0.6, Math.atan2(_v.x, Math.max(0.4, _v.z))));
        pitch = Math.max(-0.4, Math.min(0.35, -Math.atan2(_v.y, Math.max(0.6, Math.hypot(_v.x, _v.z)))));
      }
      st.yaw += (yaw - st.yaw) * Math.min(1, d * 7);
      st.pitch += (pitch - st.pitch) * Math.min(1, d * 7);
      let roll = 0;
      if (st.lean && holder.current) { roll = Math.max(-0.3, Math.min(0.3, -holder.current.worldToLocal(_v.copy(st.lean)).x * 0.75)); pitch += 0.1; }
      st.roll += (roll - st.roll) * Math.min(1, d * 6);
      if (st.neck) st.neckWas.copy(st.neck.quaternion);
      st.turned = false;
      if (st.neck?.parent && (Math.abs(st.yaw) > 0.002 || Math.abs(st.pitch) > 0.002 || Math.abs(st.roll) > 0.002)) {
        st.turned = true;
        st.neck.parent.getWorldQuaternion(_p);
        _q.setFromEuler(_e.set(st.pitch, st.yaw, st.roll, "YXZ"));
        st.neck.quaternion.premultiply(_p.clone().invert().multiply(_q).multiply(_p));
      }

      things.current?.tick((st.t / 2.6) % 1, st.t);

      if (st.face && st.t > st.faceUntil) st.face = null;
      if (st.hand && st.t > st.handUntil) st.hand = null;
      if (st.t > st.blinkAt + 0.13) st.blinkAt = st.t + 1.8 + Math.random() * 3.6;
      const face = st.hand ?? st.face ?? (pose && pose !== "fan" ? POSES[pose].face : mood), blink = lively && st.t > st.blinkAt && !SHUT.has(face), key = face + blink;
      if (key !== st.worn) { wear(root, face, blink); st.worn = key; }
    });

    return (
      <group ref={holder} {...group}>
        <group ref={body}>{root && <primitive object={root} visible={false} dispose={null} />}</group>
      </group>
    );
  },
);
