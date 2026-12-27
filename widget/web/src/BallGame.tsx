/** Keep the ball up between you. Tap it as the ring closes: the closer, the better. Flick instead of tapping for a trick shot. */
import { type MutableRefObject, useEffect, useMemo, useRef } from "react";
import { type ThreeEvent, useFrame } from "@react-three/fiber";
import { type Group, type Mesh, type MeshBasicMaterial, Vector3 } from "three";
import type { ActorApi } from "./Actor";
import type { BurstApi } from "./Bursts";
import { type BallId, ballModel } from "./balls";
import { haptic } from "./native";
import { type Hit, returned, start, trick, type Trick } from "./rally";
import { sound } from "./sound";

export type BallNews = { score: number; hits: number; combo: number; word: string; over: boolean };
const REST = new Vector3(0, 0.22, 1.95), v = new Vector3();

export function BallGame({ actor, guest, burst, on, ball: kind, onNews }: {
  actor: MutableRefObject<ActorApi | null>; guest: MutableRefObject<ActorApi | null>; burst: MutableRefObject<BurstApi | null>; on: boolean; ball: BallId; onNews: (n: BallNews) => void;
}) {
  const model = useMemo(() => ballModel(kind), [kind]);
  const ball = useRef<Group>(null), ring = useRef<Mesh>(null);
  const st = useRef({
    live: false, leg: "up" as "up" | "pass" | "down", t: 0, time: 1, from: new Vector3().copy(REST), end: new Vector3(), high: 0.55, bend: 0, bounce: false, shot: null as Trick | null, spin: 0, lost: 0,
    rally: start(), press: null as null | { x: number; y: number; at: number },
  }).current;
  const tell = (word: string, over = false) => onNews({ score: st.rally.score, hits: st.rally.hits, combo: st.rally.combo, word, over });

  const launch = () => {
    const a = actor.current;
    if (!a) return;
    st.from.copy(ball.current!.position);
    a.top(st.end);
    st.end.z += 0.12;
    Object.assign(st, { live: true, leg: "up", t: 0, time: Math.max(0.42, 0.62 - st.rally.hits * 0.008), high: 0.55, bend: 0, bounce: false, shot: null, lost: 0 });
    sound.boing(st.rally.hits);
    haptic("click");
  };
  const press = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (!on || st.lost) return;
    if (!st.live) { st.rally = start(); launch(); burst.current?.("star", st.from, 5, 0.7); tell(""); }
    else if (st.leg === "down" && st.t > 0.5) {
      const hit: Hit = returned(st.rally, st.t);
      launch();
      burst.current?.("star", st.from, hit.perfect ? 14 : 5, hit.perfect ? 1.1 : 0.7);
      if (hit.perfect) sound.heart(st.rally.combo + 2);
      tell(hit.word);
    } else return;
    st.press = { x: e.clientX, y: e.clientY, at: e.nativeEvent.timeStamp };
  };
  useEffect(() => { // a flick just after the hit turns it into a trick
    const flick = (e: PointerEvent) => {
      const p = st.press;
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (e.timeStamp - p.at > 380) st.press = null;
      else if (Math.hypot(dx, dy) > 34 && st.live && st.leg === "up" && !st.shot) {
        st.press = null;
        const shot: Trick = Math.abs(dx) > Math.abs(dy) ? "Curve" : dy < 0 ? "Rocket" : "Bounce", points = trick(st.rally, shot);
        const slow = shot === "Rocket" ? 1.35 : shot === "Curve" ? 0.95 : 1.05;
        st.t *= st.time / slow; // keep it where it is
        Object.assign(st, { shot, time: slow, high: shot === "Rocket" ? 2.3 : shot === "Curve" ? 0.4 : 0.55, bend: shot === "Curve" ? Math.sign(dx) * 1.05 : 0, bounce: shot === "Bounce" });
        sound.swish();
        haptic("heavy");
        burst.current?.("confetti", ball.current!.position, 10, 0.8);
        tell(`${shot} +${points}`);
      }
    };
    const up = () => { st.press = null; };
    addEventListener("pointermove", flick);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    return () => { removeEventListener("pointermove", flick); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); };
  });
  useEffect(() => { // leaving puts everything away
    if (!on) { Object.assign(st, { live: false, lost: 0, press: null, rally: start() }); ball.current?.position.copy(REST); }
  }, [on, st]);

  const toYou = (from: Vector3) => {
    const n = st.rally.hits;
    st.from.copy(from);
    st.end.set((Math.random() - 0.5) * Math.min(1.25, 0.5 + n * 0.06), 0.3 + Math.random() * 0.35, 2.05);
    Object.assign(st, { leg: "down", t: 0, time: Math.max(0.78, 1.45 - n * 0.035), high: 0.95, bend: 0, bounce: false });
  };
  useFrame(({ clock }, dt) => {
    const d = Math.min(dt, 0.05), a = actor.current, b = ball.current!, want = on ? 1 : 0, ringed = ring.current!, rim = ringed.material as MeshBasicMaterial;
    b.scale.setScalar(Math.max(0.0001, b.scale.x + (want - b.scale.x) * Math.min(1, d * 12)));
    b.visible = b.scale.x > 0.01;
    ringed.visible = false;
    if (!on) return;
    if (st.live) {
      st.t += d / st.time;
      const u = st.t, w = Math.min(1, u), arc = Math.sin(Math.min(1.15, u) * Math.PI);
      b.position.lerpVectors(st.from, st.end, u);
      if (st.bounce && w < 1) b.position.y = w < 0.42 ? st.from.y * (1 - (w / 0.42) ** 2) + 0.2 * (w / 0.42) ** 2 : 0.2 + (st.end.y - 0.2) * Math.sin(((w - 0.42) / 0.58) * Math.PI * 0.62) / Math.sin(Math.PI * 0.62);
      else b.position.y += arc * st.high;
      b.position.x += arc * st.bend;
      a?.look(b.position);
      guest.current?.look(b.position);
      if (st.leg !== "down" && u >= 1) { // somebody heads it
        const who = st.leg === "up" ? a : guest.current;
        who?.boing(st.shot === "Rocket" ? -0.95 : -0.55);
        who?.face(st.shot || (st.rally.hits > 0 && st.rally.hits % 5 === 0) ? "wow" : "thrilled", 700);
        burst.current?.("star", st.end, st.shot ? 12 : 3, 0.8);
        sound.boing(st.rally.hits + 2);
        haptic("tick");
        v.copy(st.end);
        if (st.leg === "up" && guest.current && st.rally.hits % 4 === 3) { // over to the visitor first
          st.from.copy(v);
          guest.current.top(st.end);
          st.end.z += 0.1;
          Object.assign(st, { leg: "pass", t: 0, time: 0.6, high: 0.5, bend: 0, bounce: false, shot: null });
        } else toYou(v);
      } else if (st.leg === "down") { // the ring closes in on where to tap, and when
        ringed.visible = true;
        ringed.position.copy(st.end);
        ringed.scale.setScalar(1 + Math.max(0, 1 - u) * 2.6);
        rim.opacity = Math.min(1, u * 1.6);
        rim.color.set(Math.abs(u - 1) < 0.11 ? "#7dff9b" : u > 0.5 ? "#ffd84d" : "#ffffff");
        if (u > 1.28) {
          Object.assign(st, { live: false, lost: 0.001 });
          a?.face("sad", 1200);
          a?.boing(-0.3);
          sound.miss();
          tell("", true);
        }
      }
      st.spin += d * (st.shot ? 16 : 7);
    } else if (st.lost) {
      st.lost += d;
      b.position.lerp(REST, Math.min(1, d * 5));
      b.position.y = 0.2 + Math.abs(Math.sin(st.lost * 7)) * 0.4 * Math.max(0, 1 - st.lost);
      st.spin += d * 3;
      if (st.lost > 1) { st.lost = 0; a?.look(null); guest.current?.look(null); }
    } else b.position.set(REST.x, REST.y + Math.abs(Math.sin(clock.elapsedTime * 2.6)) * 0.1, REST.z);
    b.rotation.set(st.spin, st.spin * 0.4, 0);
  });
  return (
    <>
      <group ref={ball} position={REST} scale={0.0001} onPointerDown={press}>
        <primitive object={model} />
        <mesh visible={false}><sphereGeometry args={[0.46, 10, 8]} /></mesh>
      </group>
      <mesh ref={ring} raycast={() => null} renderOrder={6}><ringGeometry args={[0.25, 0.29, 48]} /><meshBasicMaterial transparent depthTest={false} depthWrite={false} toneMapped={false} fog={false} /></mesh>
    </>
  );
}
