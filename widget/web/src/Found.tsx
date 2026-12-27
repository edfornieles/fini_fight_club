/** The things your Fini brought home, standing about the place. And the moment you open a new one. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type Group, Vector3 } from "three";
import type { BurstApi } from "./Bursts";
import { makeFind } from "./finds";
import type { FindId } from "./trips";

/** Newest first: x, z, size. Clear of the Fini, of the visitor, and of what the place already has in it. */
const SPOTS: [number, number, number][] = [[-1.35, -0.2, 0.95], [1.75, -1.75, 1.35], [-2.25, -1.3, 1.25], [2.75, -1.2, 1.2], [-0.95, -3, 1.6], [1, -3.2, 1.6]];
export const ROOM = SPOTS.length;

export function Finds({ out }: { out: FindId[] }) {
  return <>{out.slice(0, ROOM).map((id, i) => <One key={id} id={id} spot={SPOTS[i]} />)}</>;
}
function One({ id, spot: [x, z, size] }: { id: FindId; spot: [number, number, number] }) {
  const thing = useMemo(() => makeFind(id), [id]), at = useRef<Group>(null), born = useRef(0);
  useFrame(({ clock }, dt) => {
    born.current = Math.min(1, born.current + dt * 1.6);
    const u = born.current - 1;
    at.current!.scale.setScalar(Math.max(0.001, size * (1 + 2.7 * u ** 3 + 1.7 * u ** 2)));
    thing.tick((clock.elapsedTime / 3.2 + x) % 1);
  });
  return <group ref={at} position={[x, 0, z]} rotation-y={-x * 0.22}><primitive object={thing.object} /></group>;
}

/** Held up to the light, turning slowly. */
export function Unwrapped({ id, burst }: { id: FindId; burst: React.MutableRefObject<BurstApi | null> }) {
  const thing = useMemo(() => makeFind(id), [id]), at = useRef<Group>(null), t = useRef(0);
  useEffect(() => { for (const [k, n] of [["confetti", 40], ["star", 16]] as const) burst.current?.(k, new Vector3(0, 0.9, 2.1), n, 1.3); }, [id, burst]);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05);
    const u = Math.min(1, t.current / 0.6) - 1;
    at.current!.scale.setScalar(Math.max(0.001, 0.85 * (1 + 2.7 * u ** 3 + 1.7 * u ** 2)));
    at.current!.rotation.y = -0.4 + Math.sin(t.current * 0.8) * 0.6;
    at.current!.position.y = 0.36 + Math.sin(t.current * 1.6) * 0.025;
    thing.tick((t.current / 3.2) % 1);
  });
  return <group ref={at} position={[0, 0.36, 1.9]} scale={0.001}><primitive object={thing.object} /></group>;
}
