/** One living Fini: it breathes, blinks, looks at things, squashes when it lands and plays its moves. */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { type ThreeElements, useFrame } from "@react-three/fiber";
import { AnimationMixer, Euler, type Group, LoopOnce, LoopRepeat, type Object3D, Quaternion, Vector3 } from "three";
import { MOOD_CLIP } from "./clips";
import { type FaceName, fit, finiBody, measure, move, wear } from "./models";
import type { Mood } from "./native";

export type ActorApi = {
  /** Plays a move once, then goes back to its mood. Resolves when it ends. */
  act: (clip: string, speed?: number) => Promise<void>;
  /** A push: above 0 stretches, below 0 squashes. */
  boing: (push: number) => void;
  /** Wears a face for a while, or until told otherwise (0). null goes back to its mood. */
  face: (f: FaceName | null, ms?: number) => void;
  /** Where to look, in the world. null looks ahead. */
  look: (at: Vector3 | null) => void;
  /** The middle of its face, in the world. */
  mouth: (out: Vector3) => Vector3;
  top: (out: Vector3) => Vector3;
};

const _q = new Quaternion(), _p = new Quaternion(), _e = new Euler(), _v = new Vector3(), _w = new Vector3();

export const Actor = forwardRef<ActorApi, Omit<ThreeElements["group"], "ref" | "id"> & { fini: number; mood?: Mood; onReady?: () => void; lively?: boolean }>(
  function Actor({ fini, mood = "happy", onReady, lively = true, ...group }, api) {
    const holder = useRef<Group>(null), body = useRef<Group>(null);
    const [root, setRoot] = useState<Object3D | null>(null);
    const mixer = useMemo(() => (root ? new AnimationMixer(root) : null), [root]);
    const st = useRef({
      stretch: 0, speed: 0, face: null as FaceName | null, faceUntil: 0, worn: "", blinkAt: 1.5 + Math.random() * 3, look: null as Vector3 | null,
      yaw: 0, pitch: 0, height: 1.6, scale: 1, busy: 0, neck: null as Object3D | null, t: 0,
    }).current;
    const idle = useRef<ReturnType<AnimationMixer["clipAction"]> | null>(null);

    useEffect(() => {
      let live = true;
      setRoot(null);
      void finiBody(fini).then((b) => { if (live) setRoot(b); }, () => { /* the scene stays, without it */ });
      return () => { live = false; };
    }, [fini]);

    // Its mood decides how it stands.
    useEffect(() => {
      if (!mixer || !root) return;
      let live = true;
      void move(MOOD_CLIP[mood]).then((clip) => {
        if (!live) return;
        const next = mixer.clipAction(clip), first = !idle.current;
        next.reset().setLoop(LoopRepeat, Infinity).setEffectiveWeight(1).play();
        if (idle.current && idle.current !== next) idle.current.crossFadeTo(next, 0.45, false);
        idle.current = next;
        if (!first) return;
        mixer.update(0.01);
        const box = measure(root);
        st.scale = fit(box);
        st.height = (box.max.y - Math.max(0, box.min.y)) * st.scale;
        st.neck = root.getObjectByName("Fin_Bone_Neck") ?? null;
        root.visible = true;
        onReady?.();
      }, () => {});
      return () => { live = false; };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mixer, root, mood]);
    useEffect(() => () => { mixer?.stopAllAction(); idle.current = null; }, [mixer]);

    useImperativeHandle(api, () => ({
      async act(name, speed = 1) {
        if (!mixer) return;
        const mine = ++st.busy, clip = await move(name).catch(() => null);
        if (!clip || mine !== st.busy) return;
        const a = mixer.clipAction(clip);
        a.reset().setLoop(LoopOnce, 1).setEffectiveTimeScale(speed).setEffectiveWeight(1).fadeIn(0.18).play();
        a.clampWhenFinished = true;
        idle.current?.fadeOut(0.18);
        await new Promise((r) => setTimeout(r, Math.max(100, (clip.duration / speed - 0.3) * 1000)));
        if (mine === st.busy) idle.current?.reset().fadeIn(0.35).play();
        a.fadeOut(0.35);
      },
      boing(push) { st.speed += push * 9; },
      face(f, ms = 0) { st.face = f; st.faceUntil = ms ? st.t + ms / 1000 : Infinity; },
      look(at) { st.look = at; },
      mouth(out) {
        holder.current!.getWorldPosition(out);
        const s = holder.current!.getWorldScale(_w).y;
        out.y += Math.min(st.height * 0.48, 0.8) * s;
        out.z += 0.5 * s;
        return out;
      },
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
      mixer.update(d);

      // A soft spring: volume stays the same, so tall means thin.
      st.speed += (-st.stretch * 210 - st.speed * 11) * d;
      st.stretch = Math.max(-0.4, Math.min(0.4, st.stretch + st.speed * d));
      const s = st.scale;
      body.current.scale.set(s * (1 - st.stretch * 0.55), s * (1 + st.stretch), s * (1 - st.stretch * 0.55));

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
      if (st.neck?.parent && (Math.abs(st.yaw) > 0.002 || Math.abs(st.pitch) > 0.002)) {
        st.neck.parent.getWorldQuaternion(_p);
        _q.setFromEuler(_e.set(st.pitch, st.yaw, 0, "YXZ"));
        st.neck.quaternion.premultiply(_p.clone().invert().multiply(_q).multiply(_p));
      }

      if (st.face && st.t > st.faceUntil) st.face = null;
      if (st.t > st.blinkAt + 0.13) st.blinkAt = st.t + 1.8 + Math.random() * 3.6;
      const face = st.face ?? mood, blink = lively && st.t > st.blinkAt && face !== "love" && face !== "munch", key = face + blink;
      if (key !== st.worn && wear(root, face, blink)) st.worn = key;
    });

    return (
      <group ref={holder} {...group}>
        <group ref={body}>{root && <primitive object={root} visible={false} dispose={null} />}</group>
      </group>
    );
  },
);
