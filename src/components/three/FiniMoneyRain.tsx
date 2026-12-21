import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type Group } from "three";

/**
 * "Money rain" VFX — banknotes tumbling down around the Fini, for a big-gain
 * (strongly happy) Fini. Each note falls, drifts, and spins on two axes so it
 * flutters like paper. Pairs with the gift box / celebratory props.
 *
 * Drop it into a stage like the other VFX (rain / fireworks / sunbeams).
 */

const lcg = (seed: number) => { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };

export function FiniMoneyRain() {
  const notes = useMemo(() => {
    const r = lcg(112358);
    return Array.from({ length: 26 }, () => ({
      x: (r() - 0.5) * 3.2,
      z: -0.6 + (r() - 0.5) * 1.8,
      speed: 0.9 + r() * 0.9,
      phase: r(),
      drift: (r() - 0.5) * 0.5,
      spinA: 1.5 + r() * 2.5,
      spinB: 1.0 + r() * 2.0,
      green: r() > 0.5,
    }));
  }, []);
  const refs = useRef<(Group | null)[]>([]);

  useFrame((s) => {
    const t = s.clock.elapsedTime;
    const top = 3.2, fall = 3.8;
    notes.forEach((n, i) => {
      const g = refs.current[i];
      if (!g) return;
      const p = (t * n.speed + n.phase * fall) % fall;
      g.position.set(n.x + Math.sin(t * 0.8 + n.phase * 6) * n.drift, top - p, n.z);
      g.rotation.set(t * n.spinA + n.phase * 6, t * n.spinB, 0.3);
    });
  });

  return (
    <group>
      {notes.map((n, i) => (
        <group key={i} ref={(el) => { refs.current[i] = el; }}>
          <mesh>
            <planeGeometry args={[0.26, 0.13]} />
            <meshStandardMaterial color={n.green ? "#3aa76d" : "#d8c87a"} roughness={0.7} side={2} />
          </mesh>
          {/* faint inner panel so the note reads as a bill, not a blank card */}
          <mesh position={[0, 0, 0.001]}>
            <planeGeometry args={[0.18, 0.07]} />
            <meshStandardMaterial color={n.green ? "#2c7d51" : "#b6a45f"} roughness={0.7} side={2} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
