/** Another of your Finis, dropping in. It hops in from the side and makes itself at home. */
import { type MutableRefObject, useCallback, useRef } from "react";
import { type ThreeEvent, useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { Actor, type ActorApi } from "./Actor";
import { WAVE } from "./clips";
import type { Mood } from "./native";
import { sound } from "./sound";

export const SPOT: [number, number, number] = [1.28, 0, -0.35], HOP = 0.42;
export function Visitor({ fini, mood, actor, onPoke }: { fini: number; mood: Mood; actor: MutableRefObject<ActorApi | null>; onPoke: () => void }) {
  const place = useRef<Group>(null), st = useRef({ t: 0, hops: 0, here: false, ready: false }).current;
  const ready = useCallback(() => { st.ready = true; }, [st]);
  useFrame((_, dt) => {
    if (st.here || !st.ready) return;
    st.t += Math.min(dt, 0.05);
    const u = Math.min(1, st.t / (HOP * 4)), n = Math.floor(st.t / HOP), g = place.current!;
    g.position.set(SPOT[0] + (1 - u) * 2.4, u < 1 ? Math.abs(Math.sin((st.t / HOP) * Math.PI)) * 0.3 : 0, SPOT[2]);
    if (n > st.hops) { st.hops = n; actor.current?.boing(-0.25); sound.tap(); }
    if (u < 1) return;
    st.here = true;
    void actor.current?.act(WAVE);
  });
  const poke = (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); actor.current?.boing(0.35); actor.current?.face(mood === "sad" ? "cross" : "laugh", 1400); sound.tap(); onPoke(); };
  return (
    <group ref={place} position={[SPOT[0] + 2.4, 0, SPOT[2]]} scale={0.8} onPointerDown={poke}>
      <Actor ref={actor} fini={fini} mood={mood} onReady={ready} />
      <mesh position={[0, 0.9, 0.2]} visible={false}><boxGeometry args={[1.4, 1.9, 0.7]} /></mesh>
    </group>
  );
}
