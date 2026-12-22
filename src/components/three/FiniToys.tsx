/**
 * Playful real-time 3D toy & snack interactions for a Fini's own room:
 * - `ball`: arcs a glossy pastel ball in, bounces twice with squash/stretch, fades out.
 * - `snack`: tosses a shiny red berry/apple straight to the Fini, pops into sparkle crumbs.
 */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group, Mesh } from "three";

export type FiniToyAction = {
  kind: "ball" | "snack";
  seq: number;
};

export function FiniToys({ action }: { action: FiniToyAction | null }) {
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
    }

    const t = clock.elapsedTime - (startRef.current ?? clock.elapsedTime);

    // ── Bouncing Ball ──
    if (ballRef.current) {
      if (action.kind !== "ball" || t > 2.4) {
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
