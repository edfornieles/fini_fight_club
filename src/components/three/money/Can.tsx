/** A small tin watering can, and the water out of it. */
import { forwardRef, type MutableRefObject, useImperativeHandle, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CatmullRomCurve3, type Group, type InstancedMesh, LatheGeometry, MeshBasicMaterial, MeshStandardMaterial, Object3D, TorusGeometry, TubeGeometry, Vector2, Vector3 } from "three";
import { createRng } from "../../../game/rng";
import { useDrawn } from "../weather/kit";

/** Where it is held, how far it is tipped (0 to 1), and whether anyone has it. */
export type CanPose = { grip: Vector3; tip: number; shown: boolean };
export type PourApi = { spout: (out: Vector3) => Vector3 };
const N = 46, o = new Object3D(), from = new Vector3(), SPOUT = new Vector3(0.335, 0.07, 0);

export const Can = forwardRef<PourApi, { pose: MutableRefObject<CanPose>; onto: MutableRefObject<{ root: Vector3 }>; onDrop: () => void }>(function Can({ pose, onto, onDrop }, api) {
  const all = useRef<Group>(null), drops = useRef<InstancedMesh>(null), rng = useMemo(() => createRng(5), []);
  const tin = useDrawn(() => new MeshStandardMaterial({ color: "#46b7c9", emissive: "#46b7c9", emissiveIntensity: 0.05, roughness: 0.35 }), []);
  const trim = useDrawn(() => new MeshStandardMaterial({ color: "#ffe08a", emissive: "#ffe08a", emissiveIntensity: 0.06, roughness: 0.4 }), []);
  const wet = useDrawn(() => new MeshBasicMaterial({ color: "#d9f3ff", transparent: true, opacity: 0.9, toneMapped: false, fog: false }), []);
  const body = useDrawn(() => new LatheGeometry([[0, -0.13], [0.125, -0.13], [0.14, -0.11], [0.125, 0.07], [0.09, 0.09], [0.085, 0.075], [0, 0.06]].map(([x, y]) => new Vector2(x, y)), 32), []);
  const band = useDrawn(() => new TorusGeometry(0.134, 0.011, 10, 40), []), handle = useDrawn(() => new TorusGeometry(0.098, 0.017, 10, 28, Math.PI), []);
  const spout = useDrawn(() => new TubeGeometry(new CatmullRomCurve3([new Vector3(0.1, -0.07, 0), new Vector3(0.2, -0.04, 0), new Vector3(0.31, 0.06, 0)]), 20, 0.022, 10), []);
  const rose = useDrawn(() => new LatheGeometry([[0, 0], [0.022, 0], [0.052, 0.045], [0.05, 0.055], [0, 0.062]].map(([x, y]) => new Vector2(x, y)), 24), []);
  const bits = useMemo(() => Array.from({ length: N }, () => ({ p: new Vector3(), v: new Vector3(), on: false })), []);
  const st = useRef({ size: 0, turn: 0, next: 0, owed: 0 }).current;
  useImperativeHandle(api, () => ({ spout: (out) => all.current!.localToWorld(out.copy(SPOUT)) }), []);
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), p = pose.current, a = all.current!;
    st.size += ((p.shown ? 1 : 0) - st.size) * Math.min(1, d * 9);
    a.visible = st.size > 0.02;
    a.scale.setScalar(st.size);
    st.turn += (-p.tip * 0.95 - st.turn) * Math.min(1, d * 9);
    // Held by its handle: it hangs from the paw and swings a little.
    a.rotation.z = st.turn;
    a.position.set(p.grip.x + 0.02 - Math.sin(-st.turn) * 0.12, p.grip.y - 0.17 * Math.cos(st.turn), p.grip.z + 0.09);
    st.owed += p.shown && p.tip > 0.7 ? d * 42 : 0;
    while (st.owed >= 1) {
      st.owed--;
      const b = bits[st.next++ % N];
      a.updateWorldMatrix(false, false);
      b.p.copy(a.localToWorld(from.set(SPOUT.x + (rng.next() - 0.5) * 0.05, SPOUT.y + (rng.next() - 0.5) * 0.06, (rng.next() - 0.5) * 0.06)));
      const fall = Math.sqrt((2 * Math.max(0.1, b.p.y)) / 6.5), to = onto.current.root; // aimed: a gardener doesn't miss
      b.v.set((to.x - b.p.x) / fall + (rng.next() - 0.5) * 0.3, 0.1, (to.z - b.p.z) / fall + (rng.next() - 0.5) * 0.3);
      b.on = true;
    }
    bits.forEach((b, i) => {
      if (b.on) { b.v.y -= 6.5 * d; b.p.addScaledVector(b.v, d); if (b.p.y < 0.02) { b.on = false; onDrop(); } }
      o.position.copy(b.p);
      o.rotation.z = Math.atan2(b.v.y, b.v.x) - Math.PI / 2;
      o.scale.set(b.on ? 0.012 : 0, b.on ? 0.028 : 0, b.on ? 0.012 : 0);
      o.updateMatrix();
      drops.current!.setMatrixAt(i, o.matrix);
    });
    drops.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <group ref={all} visible={false}>
        <mesh geometry={body} material={tin} raycast={() => null} /><mesh geometry={band} material={trim} position-y={-0.075} rotation-x={Math.PI / 2} raycast={() => null} />
        <mesh geometry={handle} material={trim} position-y={0.075} raycast={() => null} /><mesh geometry={spout} material={tin} raycast={() => null} />
        <mesh geometry={rose} material={trim} position={[0.3, 0.052, 0]} rotation-z={-0.75} raycast={() => null} />
      </group>
      <instancedMesh ref={drops} args={[undefined, undefined, N]} material={wet} frustumCulled={false} raycast={() => null} renderOrder={6}><sphereGeometry args={[1, 8, 6]} /></instancedMesh>
    </>
  );
});
