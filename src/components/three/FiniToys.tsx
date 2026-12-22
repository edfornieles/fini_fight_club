/**
 * Playful real-time 3D toy & snack interactions for a Fini's own room:
 * - `ball`: arcs a glossy pastel ball in, bounces twice with squash/stretch, fades out.
 * - `snack`: tosses a shiny red berry/apple straight to the Fini, pops into sparkle crumbs.
 */
import { useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3, type Group, type Mesh, type Object3D } from "three";
import { CATCH_THROW } from "../../lib/finiAssets";

const _a = new Vector3(), _b = new Vector3(), _from = new Vector3(), _rel = new Vector3(), _c = new Vector3();

export type FiniToyAction = {
  kind: "ball" | "snack";
  /** Where a hand-thrown ball leaves from (world space). */
  from?: [number, number, number];
  seq: number;
};

export function FiniToys({ action, rigRef }: { action: FiniToyAction | null; rigRef?: MutableRefObject<Object3D | null> }) {
  const hands = useRef<{ l: Object3D; r: Object3D } | null>(null);
  const released = useRef(false);
  const ballSize = useRef(0);
  const startRef = useRef<number | null>(null);
  const lastSeq = useRef<number>(-1);
  const ballRef = useRef<Group>(null);
  const snackRef = useRef<Group>(null);
  const burstRef = useRef<Group>(null);
  const crumbs = useRef<(Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    if (!action) {
      if (ballRef.current) ballRef.current.visible = false;
      if (snackRef.current) snackRef.current.visible = false;
      if (burstRef.current) burstRef.current.visible = false;
      return;
    }

    if (action.seq !== lastSeq.current) {
      lastSeq.current = action.seq;
      startRef.current = clock.elapsedTime;
      released.current = false;
      ballSize.current = 0;
    }

    const t = clock.elapsedTime - (startRef.current ?? clock.elapsedTime);

    // ── Bouncing Ball ──
    if (ballRef.current) {
      const rig = rigRef?.current;
      if (rig && !hands.current) {
        const l = rig.getObjectByName("Fin_Bone_Hand_L"), r = rig.getObjectByName("Fin_Bone_Hand_R");
        if (l && r) hands.current = { l, r };
      }
      const H = hands.current;
      if (action.kind === "ball" && H) {
        // Catch-and-throw: the ball homes into the Fini's hands at the catch
        // frame, rides between them, then flies back toward the camera.
        const { catchAt, releaseAt } = CATCH_THROW;
        const b = ballRef.current;
        H.l.getWorldPosition(_a); H.r.getWorldPosition(_b);
        const mid = _a.add(_b).multiplyScalar(0.5);
        b.parent?.worldToLocal(mid);
        // Ball sized to fill the gap between the paws (diameter ≈ 0.9 × span).
        const span = Math.max(0.12, H.l.getWorldPosition(_b).distanceTo(H.r.getWorldPosition(_c)));
        if (!ballSize.current) ballSize.current = Math.min(1, (span * 0.9) / 0.4);
        const size = ballSize.current;
        mid.z += 0.2 * size * 0.9; // sit just in front of the paws
        b.visible = t < releaseAt + 1.0;
        let squash = 1;
        if (t < catchAt) {
          const p = t / catchAt;
          if (action.from) _from.set(...action.from); else _from.set(0.75, 1.05, 3.3);
          b.position.lerpVectors(_from, mid, p);
          b.position.y += Math.sin(p * Math.PI) * 0.55;
        } else if (t < releaseAt) {
          b.position.copy(mid);
          if (t - catchAt < 0.1) squash = 0.8;
        } else {
          if (!released.current) { released.current = true; _rel.copy(mid); }
          const p = Math.min(1, (t - releaseAt) / 0.95);
          b.position.set(_rel.x + p * -0.5, _rel.y + Math.sin(p * Math.PI) * 0.7 + p * 0.3, _rel.z + p * 3.6);
        }
        b.scale.set(size / Math.sqrt(squash), size * squash, size / Math.sqrt(squash));
        b.rotation.z = t * (t < catchAt || t > releaseAt ? 9 : 1.5);
        b.rotation.x = t * 4.2;
      } else if (action.kind !== "ball" || t > 2.4) {
        ballRef.current.visible = false;
      } else {
        ballRef.current.visible = true;
        // Parabolic throw from right-front to center-left with 2 playful bounces
        let x = 0;
        let y = 0.22;
        let z = 0;
        let squash = 1;
        if (t < 0.72) {
          const p = t / 0.72;
          x = 1.9 - p * 1.55;
          z = 1.4 - p * 1.25;
          y = 0.55 + Math.sin(p * Math.PI) * 1.45 - p * 0.35;
        } else if (t < 1.25) {
          const p = (t - 0.72) / 0.53;
          x = 0.35 - p * 0.65;
          z = 0.15 - p * 0.1;
          y = 0.22 + Math.sin(p * Math.PI) * 0.78;
          if (p < 0.12) squash = 0.78;
        } else if (t < 1.72) {
          const p = (t - 1.25) / 0.47;
          x = -0.3 - p * 0.5;
          z = 0.05;
          y = 0.22 + Math.sin(p * Math.PI) * 0.34;
          if (p < 0.12) squash = 0.85;
        } else {
          const p = (t - 1.72) / 0.68;
          x = -0.8 - p * 0.55;
          z = 0.05;
          y = 0.22;
          const fade = Math.max(0.01, 1 - p);
          ballRef.current.scale.setScalar(fade);
        }
        ballRef.current.position.set(x, y, z);
        if (t < 1.72) {
          ballRef.current.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
        }
        ballRef.current.rotation.z = t * 7.5;
        ballRef.current.rotation.x = t * 4.2;
      }
    }

    // ── Snack Toss + Sparkle Crumbs ──
    if (snackRef.current && burstRef.current) {
      if (action.kind !== "snack" || t > 1.9) {
        snackRef.current.visible = false;
        burstRef.current.visible = false;
      } else if (t < 0.68) {
        snackRef.current.visible = true;
        burstRef.current.visible = false;
        const p = t / 0.68;
        snackRef.current.position.set(
          -1.65 + p * 1.68,
          0.6 + Math.sin(p * Math.PI) * 1.25 + p * 0.25,
          1.35 - p * 1.15,
        );
        snackRef.current.rotation.z = Math.sin(p * Math.PI * 2) * 0.45;
        snackRef.current.scale.setScalar(1 - p * 0.18);
      } else {
        snackRef.current.visible = false;
        burstRef.current.visible = true;
        const p = Math.min(1, (t - 0.68) / 0.95);
        burstRef.current.position.set(0.02, 0.92, 0.28);
        crumbs.current.forEach((m, i) => {
          if (!m) return;
          const ang = (i / 8) * Math.PI * 2;
          const r = 0.14 + p * 0.72;
          m.position.set(Math.cos(ang) * r, Math.sin(ang) * r + p * 0.28 - p * p * 0.35, 0.08);
          m.scale.setScalar(Math.max(0.01, (1 - p) * 0.095));
          m.rotation.z = p * 5 + i;
        });
      }
    }
  });

  return (
    <group>
      {/* Cute pastel bouncing ball */}
      <group ref={ballRef} visible={false}>
        <mesh>
          <sphereGeometry args={[0.2, 24, 18]} />
          <meshStandardMaterial color="#ff7ca3" roughness={0.35} metalness={0.05} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 4]}>
          <torusGeometry args={[0.195, 0.024, 10, 28]} />
          <meshBasicMaterial color="#fff8e8" toneMapped={false} />
        </mesh>
      </group>

      {/* Shiny red snack berry / apple with little green leaf */}
      <group ref={snackRef} visible={false}>
        <mesh>
          <sphereGeometry args={[0.17, 20, 16]} />
          <meshStandardMaterial color="#f04e5e" roughness={0.3} metalness={0.05} />
        </mesh>
        <mesh position={[0.04, 0.19, 0]} rotation={[0, 0, -0.5]}>
          <sphereGeometry args={[0.075, 10, 8]} />
          <meshBasicMaterial color="#67d279" toneMapped={false} />
        </mesh>
      </group>

      {/* Sparkle crumbs when snack lands */}
      <group ref={burstRef} visible={false}>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh
            key={i}
            ref={(el) => {
              crumbs.current[i] = el;
            }}
          >
            <octahedronGeometry args={[1, 0]} />
            <meshBasicMaterial
              color={i % 2 === 0 ? "#fde047" : "#f9a8d4"}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}
