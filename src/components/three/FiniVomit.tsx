import { useMemo, useRef } from "react";
import type { MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3, type Group, type Mesh, type Object3D } from "three";

/**
 * "Vomit" VFX — a green-yellow fluid gush pouring from the Fini's mouth into a
 * puddle on the floor. The emitter is ATTACHED to the head bone (passed via
 * `mouthRef`) so it tracks the mouth exactly through the animation, whatever the
 * pose/scale — guessing world coords doesn't survive the hunch + framing. The
 * original was a Houdini fluid sim; this reads the same. For sick vomit clips.
 */

const lcg = (seed: number) => { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };

// Head-bone → mouth offset. The head bone sits at the NECK; the head sphere
// rises ~1 unit above it, so the mouth (front, lower face) is well UP and
// forward of the bone. Measured from the head-skinned verts on the model.
const MOUTH = new Vector3(0, 0.28, 0.36);
const G = -3.0; // gravity on the gush

export function FiniVomit({ rigRef }: { rigRef?: MutableRefObject<Object3D | null> }) {
  const blobs = useMemo(() => {
    const r = lcg(909324);
    return Array.from({ length: 30 }, () => {
      const T = 0.7 + r() * 0.4;
      return {
        vx: (r() - 0.5) * 0.18,
        vy: r() * 0.12,            // small upward spit, then gravity
        vz: 0.05 + r() * 0.22,     // a little forward, out of the mouth
        T,
        phase: r() * T,
        size: 0.026 + r() * 0.03,
        green: r() > 0.5,
      };
    });
  }, []);
  const refs = useRef<(Group | null)[]>([]);
  const emitter = useRef<Group>(null);
  const puddle = useRef<Mesh>(null);
  const tmp = useMemo(() => new Vector3(), []);
  // Mouth offset captured in the head bone's LOCAL frame (once), so the emit
  // point follows the head's ROTATION too — otherwise a fixed world offset
  // slides onto the cheek when the head turns/tilts during the heave.
  const localOffset = useRef<Vector3 | null>(null);
  const headBone = useRef<Object3D | null>(null);

  useFrame((s) => {
    const t = s.clock.elapsedTime;
    // Flow surges and ebbs — sometimes a big heave, sometimes a trickle.
    const intensity = 0.16 + 0.84 * (0.5 + 0.5 * Math.sin(t * 0.85));
    const activeFrac = 0.22 + 0.78 * intensity;

    // Mouth world position via the head bone, tracking position AND rotation.
    let mx = 0, my = 0.9, mz = 0.36;
    if (!headBone.current) headBone.current = rigRef?.current?.getObjectByName("Fin_Bone_Head") ?? null;
    const bone = headBone.current;
    if (bone) {
      if (!localOffset.current) {
        bone.getWorldPosition(tmp).add(MOUTH);
        localOffset.current = bone.worldToLocal(tmp.clone());
      }
      tmp.copy(localOffset.current);
      bone.localToWorld(tmp);
      mx = tmp.x; my = tmp.y; mz = tmp.z;
    }
    if (emitter.current) emitter.current.position.set(mx, my, mz);
    if (puddle.current) {
      puddle.current.position.set(mx, 0.015, mz + 0.14);
      const p = (0.6 + 0.55 * intensity) * (0.95 + Math.sin(t * 3) * 0.05);
      puddle.current.scale.set(p, 1, p);
    }
    // Blobs are children of the emitter (origin = mouth); they arc down to floor.
    blobs.forEach((b, i) => {
      const g = refs.current[i];
      if (!g) return;
      if (i / blobs.length > activeFrac) { g.scale.setScalar(0); return; } // ebb: fewer blobs
      const tau = (t + b.phase) % b.T;
      let y = b.vy * tau + 0.5 * G * tau * tau;
      if (my + y < 0.04) y = 0.04 - my; // splat at floor
      g.position.set(b.vx * tau, y, b.vz * tau);
      g.scale.setScalar(Math.max(0.15, 1 - tau / b.T) * (0.5 + 0.5 * intensity));
    });
  });

  return (
    <group>
      {/* Spreading puddle on the floor (world space, below the mouth). */}
      <mesh ref={puddle} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.3, 24]} />
        <meshStandardMaterial color="#7e9a30" roughness={0.25} transparent opacity={0.72} />
      </mesh>

      {/* Gush emitter — tracks the mouth bone. */}
      <group ref={emitter}>
        {blobs.map((b, i) => (
          <group key={i} ref={(el) => { refs.current[i] = el; }}>
            <mesh>
              <sphereGeometry args={[b.size, 8, 6]} />
              <meshStandardMaterial color={b.green ? "#9bb83e" : "#bcc94f"} roughness={0.3} transparent opacity={0.92} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
