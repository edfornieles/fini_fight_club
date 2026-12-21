import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import { AdditiveBlending, type Group } from "three";

/**
 * "Cold / windy" environment VFX — horizontal wind streaks blowing across the
 * scene (additive slivers that recycle), drifting frost flecks, and a cool blue
 * key + ambient so the Fini reads chilled. For littlecold / shiver clips.
 *
 * Drop it into a stage like the other VFX (rain / fireworks / sunbeams).
 */

const lcg = (seed: number) => { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };

export function FiniCold() {
  const streaks = useMemo(() => {
    const r = lcg(909090);
    return Array.from({ length: 14 }, () => ({
      y: 0.3 + r() * 2.2,
      z: -0.8 + r() * 1.6,
      len: 0.5 + r() * 0.7,
      speed: 2.5 + r() * 2.6,
      phase: r(),
      thick: 0.012 + r() * 0.02,
      op: 0.16 + r() * 0.24,
    }));
  }, []);
  const refs = useRef<(Group | null)[]>([]);

  useFrame((s) => {
    const t = s.clock.elapsedTime;
    const span = 6;
    streaks.forEach((st, i) => {
      const g = refs.current[i];
      if (!g) return;
      const x = ((t * st.speed + st.phase * span) % span) - span / 2; // blow +x, wrap
      g.position.set(x, st.y, st.z);
    });
  });

  return (
    <group>
      {/* Cold key + ambient. */}
      <directionalLight position={[-4, 3, 2]} intensity={0.7} color="#cfe4ff" />
      <ambientLight intensity={0.18} color="#bcd6ff" />

      {/* Frosty pale floor at the Fini's feet. */}
      <mesh position={[0, 0.01, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.7, 40]} />
        <meshBasicMaterial color="#e0ecff" transparent opacity={0.2} toneMapped={false} />
      </mesh>

      {/* Wind streaks. */}
      {streaks.map((st, i) => (
        <group key={i} ref={(el) => { refs.current[i] = el; }}>
          <mesh>
            <boxGeometry args={[st.len, st.thick, st.thick]} />
            <meshBasicMaterial color="#dbeaff" transparent opacity={st.op} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Frost flecks carried on the wind. */}
      <Sparkles count={50} scale={[5.5, 4.5, 3.5]} position={[0, 1.4, 0]} size={2.2} speed={0.6} opacity={0.7} color="#eaf3ff" noise={1.4} />
    </group>
  );
}
