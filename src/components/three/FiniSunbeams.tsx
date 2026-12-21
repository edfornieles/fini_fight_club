import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import { AdditiveBlending, DoubleSide, type Group } from "three";

/**
 * "Super sunny" environment VFX — wide, soft, diffused god-ray shafts, a warm
 * pool of sunlight on the floor at the Fini's feet, and fine motes drifting in
 * the air. Warm key + ambient so the Fini reads sunlit. Drop it into a stage
 * like the other VFX (rain / fireworks).
 */

const lcg = (seed: number) => { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };

export function FiniSunbeams() {
  const sway = useRef<Group>(null);

  // Wide, soft, overlapping shafts → a diffuse wash rather than hard rays.
  const beams = useMemo(() => {
    const r = lcg(424242);
    return Array.from({ length: 8 }, (_, i) => ({
      x: 0.1 + i * 0.5 + (r() - 0.5) * 0.3,
      z: -0.7 - r() * 1.6,
      radius: 0.55 + r() * 0.5,   // much wider than before
      height: 7,
      opacity: 0.03 + r() * 0.03, // lower → more diffused
    }));
  }, []);

  useFrame((s) => {
    if (sway.current) sway.current.rotation.z = -0.3 + Math.sin(s.clock.elapsedTime * 0.16) * 0.025;
  });

  return (
    <group>
      {/* Warm sun key + fill. */}
      <directionalLight position={[4, 7, 3]} intensity={1.5} color="#ffe6ac" />
      <ambientLight intensity={0.35} color="#fff1d2" />

      {/* Warm pool of sunlight on the floor, at the Fini's feet (y≈0). */}
      <mesh position={[0, 0.01, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[3, 48]} />
        <meshBasicMaterial color="#f1dfb0" transparent opacity={0.5} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.02, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.5, 48]} />
        <meshBasicMaterial color="#fff3d0" transparent opacity={0.5} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>

      {/* Wide, soft, diffused god-ray shafts. */}
      <group ref={sway} position={[0.6, 2.7, 0]} rotation={[0, 0, -0.3]}>
        {beams.map((b, i) => (
          <mesh key={i} position={[b.x, 0, b.z]}>
            <coneGeometry args={[b.radius, b.height, 20, 1, true]} />
            <meshBasicMaterial color="#ffe8a8" transparent opacity={b.opacity} blending={AdditiveBlending} side={DoubleSide} depthWrite={false} toneMapped={false} />
          </mesh>
        ))}
      </group>

      {/* Fine motes drifting in the air. */}
      <Sparkles count={150} scale={[6.5, 5.5, 4.5]} position={[0, 1.6, 0]} size={1.6} speed={0.18} opacity={0.7} color="#fff0c6" noise={0.8} />
      <Sparkles count={36} scale={[4, 4.2, 3]} position={[0.3, 1.5, 0.4]} size={3.5} speed={0.1} opacity={0.85} color="#fff8e0" />
    </group>
  );
}
