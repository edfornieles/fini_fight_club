/**
 * Shared Ni no Kuni / Studio Ghibli lighting rig, grounding shadows, and
 * whisper-soft ambient sparkles. Zero external HDR downloads — uses
 * procedural <Lightformer> panels inside <Environment>.
 */
import { useMemo } from "react";
import { ContactShadows, Environment, Lightformer, Sparkles } from "@react-three/drei";
import { currentPhase } from "../../lib/daylight";
import { type DayPart, partLight } from "../../lib/dayparts";

export type FiniLightingProps = {
  /** Soft grounded contact shadow pool beneath the feet (skip on tiny thumbs). */
  shadows?: boolean;
  /** Width/depth of the contact shadow plane. */
  shadowScale?: number;
  /** Contact shadow softness & strength. */
  shadowOpacity?: number;
  shadowBlur?: number;
  /** Subtle warm floating dust motes / magic sparkles. */
  sparkles?: boolean;
  sparkleCount?: number;
  sparkleScale?: [number, number, number];
  /** Slightly warmer/cooler tint for mood or time-of-day. */
  keyColor?: string;
  rimColor?: string;
  groundBounce?: string;
  /** Disable the procedural environment map on dense thumbnail grids. */
  env?: boolean;
  /** The hour of the scene, when it isn't the hour outside. */
  phase?: DayPart;
};

export function FiniLighting({
  shadows = false,
  shadowScale = 5,
  shadowOpacity = 0.28,
  shadowBlur = 2.4,
  sparkles = false,
  sparkleCount = 16,
  sparkleScale = [4.2, 2.8, 2.4],
  keyColor,
  rimColor,
  groundBounce,
  env = true,
  phase,
}: FiniLightingProps) {
  const sky = useMemo(() => partLight(phase ?? currentPhase()), [phase]);
  return (
    <>
      {/* Open-sky bounce so shadows stay warm/pastel instead of muddy grey */}
      <hemisphereLight args={["#eef6ff", groundBounce ?? sky.bounce, 0.62]} />
      <ambientLight intensity={0.1} color="#fffaf2" />

      {/* Warm sunlit key */}
      <directionalLight position={[4, 6.5, 5]} intensity={1.95} color={keyColor ?? sky.key} />
      {/* Cool sky rim light to separate silhouettes cleanly */}
      <directionalLight position={[-4.5, 3.2, -3.5]} intensity={0.55} color={rimColor ?? sky.rim} />

      {/* Procedural plush studio bounce for satin crowns/trinkets */}
      {env && (
        <Environment resolution={128} frames={1}>
          <Lightformer
            form="ring"
            intensity={1.5}
            position={[0, 6, 2]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={10}
            color="#fff7ea"
          />
          <Lightformer
            form="rect"
            intensity={1.2}
            position={[-6, 2, 4]}
            rotation={[0, Math.PI / 3, 0]}
            scale={[6, 6, 1]}
            color="#d8eeff"
          />
          <Lightformer
            form="rect"
            intensity={0.9}
            position={[6, 1, -2]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[6, 5, 1]}
            color="#ffe5f0"
          />
        </Environment>
      )}

      {/* Grounding pool under feet so characters feel physically seated */}
      {shadows && (
        <ContactShadows
          position={[0, 0.002, 0]}
          opacity={shadowOpacity}
          scale={shadowScale}
          blur={shadowBlur}
          far={2.6}
          resolution={256}
          color="#5c5e8a"
        />
      )}

      {/* Gentle Ni no Kuni floating sunlit motes */}
      {sparkles && (
        <Sparkles
          count={sparkleCount}
          scale={sparkleScale}
          position={[0, 1.35, -0.3]}
          size={2.6}
          speed={0.22}
          opacity={0.48}
          color="#fff7d6"
        />
      )}
    </>
  );
}
