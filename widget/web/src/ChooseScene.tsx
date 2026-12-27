/** Everyone from the pack, standing in the meadow. Tap the one you love most. */
import { useEffect, useRef } from "react";
import { type Group, type Mesh, Vector3 } from "three";
import { useFrame } from "@react-three/fiber";
import { Actor, type ActorApi } from "./Actor";
import { Bursts, type BurstApi } from "./Bursts";
import { Camera } from "./camera";
import { CHEER } from "./clips";
import { clock } from "./clock";
import { lightAt } from "./light";
import { Place } from "./Place";
import { haptic } from "./native";
import { sound } from "./sound";

// Two at the back, three at the front, so five fit across a phone.
const SPOTS: [number, number][] = [[-0.98, 0.7], [0, 1.15], [0.98, 0.7], [-0.62, -0.75], [0.62, -0.75]];

export function ChooseScene({ ids, picked, onPick }: { ids: number[]; picked: number; onPick: (id: number) => void }) {
  const actors = useRef<Record<number, ActorApi | null>>({}), spots = useRef<Record<number, Group | null>>({}), lights = useRef<Record<number, Mesh | null>>({}), burst = useRef<BurstApi>(null);
  const at = SPOTS[ids.indexOf(picked)] ?? null;
  useEffect(() => {
    const a = actors.current[picked];
    if (!a) return;
    sound.cheer();
    haptic("click");
    a.boing(0.5);
    a.face("love", 2200);
    void a.act(CHEER, 1.2);
    burst.current?.("heart", a.top(new Vector3()), 12);
    for (const id of ids) actors.current[id]?.look(id === picked ? null : a.mouth(new Vector3()));
  }, [picked, ids]);
  useFrame((_, dt) => {
    for (const id of ids) {
      const g = spots.current[id], s = 0.47 * (picked && id !== picked ? 0.92 : id === picked ? 1.14 : 1);
      if (g) g.scale.setScalar(g.scale.x + (s - g.scale.x) * Math.min(1, dt * 8));
      const l = lights.current[id];
      if (l) l.scale.setScalar(l.scale.x + ((id === picked ? 1 : 0.001) - l.scale.x) * Math.min(1, dt * 8));
    }
  });
  return (
    <>
      <Camera at={at ? [at[0] * 0.5, 1.35, 5.9] : [0, 1.75, 6.8]} look={at ? [at[0] * 0.62, 0.62, 0] : [0, 0.62, 0]} across={at ? 2.4 : 3.1} />
      <Place name="meadow" phase={lightAt(clock(), undefined, {})} sky="" series={[]} />
      {ids.map((id, i) => (
        <group key={id} ref={(g) => void (spots.current[id] = g)} position={[SPOTS[i][0], 0, SPOTS[i][1]]} rotation-y={-SPOTS[i][0] * 0.22} scale={0.47}
          onPointerDown={(e) => { e.stopPropagation(); onPick(id); }}>
          <Actor ref={(a) => void (actors.current[id] = a)} fini={id} mood="happy" />
          <mesh ref={(m) => void (lights.current[id] = m)} position-y={0.02} rotation-x={-Math.PI / 2} scale={0.001}><circleGeometry args={[1, 48]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.4} depthWrite={false} /></mesh>
          <mesh position-y={0.9} visible={false}><boxGeometry args={[1.8, 2.1, 1]} /></mesh>
        </group>
      ))}
      <Bursts ref={burst} />
    </>
  );
}
