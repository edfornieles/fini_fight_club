/** The treats in My Guys as little 3D foods, and one on its way to a Finiboo. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Mesh, type Group, type Material } from "three";
import { itemModel } from "./itemModels";
import type { SnackKind } from "../../game/energy";

/** The same model as in battles, small enough for a tray. */
export function Food({ kind, size = 0.2 }: { kind: SnackKind; size?: number }) {
  const model = useMemo(() => itemModel(kind), [kind]);
  useEffect(() => () => model.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as Material).dispose(); } }), [model]);
  return <primitive object={model} position={[0, size / 2, 0]} scale={size} />;
}

/** A treat drifting in a soft arc from the tray to a Fini's mouth, glowing as it goes. */
export function FlyingSnack({ kind, from, to, start, dur = 1.1 }: { kind: SnackKind; from: [number, number, number]; to: [number, number, number]; start: number; dur?: number }) {
  const g = useRef<Group>(null);
  useFrame(({ clock }) => {
    const el = g.current;
    if (!el) return;
    const t = Math.min(1, (clock.elapsedTime - start) / dur);
    const e = t * t * (3 - 2 * t);
    el.position.set(from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e + Math.sin(Math.PI * e) * 0.7, from[2] + (to[2] - from[2]) * e);
    el.rotation.y += 0.08;
    el.scale.setScalar(1 + Math.sin(Math.PI * e) * 0.5 - (t > 0.9 ? (t - 0.9) * 8 : 0));
  });
  return (
    <group ref={g} position={from}>
      <Food kind={kind} />
      <pointLight color="#fff0b0" intensity={0.5} distance={1} />
    </group>
  );
}
