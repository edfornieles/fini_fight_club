import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import { CanvasTexture, type Mesh, type Sprite } from "three";

/**
 * Gentle, contained mood aura for showcase views (profile hero, home-screen
 * widget). Unlike the environment VFX (sunbeams/rain/storm), this stays close to
 * the Fini and never washes out its colours — it's an emotional "tell":
 *
 *   happy   — warm peach halo, rising hearts, golden sparkles
 *   neutral — a faint soft halo, nothing more
 *   sad     — a dim blue halo
 *   sick    — the same, greyer
 *
 * No rain here: rain means it is raining, not that a Fini is sad.
 *
 * Framing assumes the FiniStage camera (feet at y=0, head ≈ y 1.8).
 */

type AuraMood = "happy" | "neutral" | "sad" | "sick";

function radialTexture(inner: string, outer: string): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, inner);
  grd.addColorStop(1, outer);
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

function heartTexture(color: string): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(32, 54);
  g.bezierCurveTo(4, 36, 6, 12, 22, 12);
  g.bezierCurveTo(28, 12, 32, 18, 32, 22);
  g.bezierCurveTo(32, 18, 36, 12, 42, 12);
  g.bezierCurveTo(58, 12, 60, 36, 32, 54);
  g.fill();
  return new CanvasTexture(c);
}

/** Soft tinted glow behind the Fini. Normal (not additive) blending so the tint
 *  actually shows on the pale card backgrounds instead of blowing out to white. */
function Halo({ color, opacity, scale = 2.1 }: { color: string; opacity: number; scale?: number }) {
  const tex = useMemo(() => radialTexture(color, "rgba(255,255,255,0)"), [color]);
  const ref = useRef<Mesh>(null);
  useFrame((s) => {
    if (ref.current) {
      const p = 1 + Math.sin(s.clock.elapsedTime * 1.4) * 0.04; // slow breathe
      ref.current.scale.set(scale * p, scale * p, 1);
    }
  });
  return (
    <mesh ref={ref} position={[0, 0.95, -0.7]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={tex} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/** A handful of hearts that float up, sway, and fade — looped. */
function RisingHearts() {
  const tex = useMemo(() => heartTexture("#ff7eb3"), []);
  const seeds = useMemo(
    () => Array.from({ length: 6 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (0.45 + (i * 0.13) % 0.35), phase: i / 6, speed: 0.16 + (i % 3) * 0.03, size: 0.16 + (i % 3) * 0.04 })),
    [],
  );
  const refs = useRef<(Sprite | null)[]>([]);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    seeds.forEach((h, i) => {
      const sp = refs.current[i];
      if (!sp) return;
      const k = (t * h.speed + h.phase) % 1;           // 0 → 1 lifecycle
      sp.position.set(h.x + Math.sin((t + i) * 2) * 0.06, 0.7 + k * 1.5, 0.25);
      const fade = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
      (sp.material as any).opacity = Math.max(0, fade) * 0.95;
      const sz = h.size * (0.8 + k * 0.4);
      sp.scale.set(sz, sz, 1);
    });
  });
  return (
    <>
      {seeds.map((_, i) => (
        <sprite key={i} ref={(el) => { refs.current[i] = el; }}>
          <spriteMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
        </sprite>
      ))}
    </>
  );
}

export function FiniMoodAura({ mood }: { mood?: AuraMood | null }) {
  if (!mood) return null;
  if (mood === "happy") {
    return (
      <group>
        <Halo color="rgba(255,150,180,0.55)" opacity={0.9} />
        <RisingHearts />
        <Sparkles count={26} scale={[2.2, 2.2, 1.2]} position={[0, 1.1, 0.2]} size={3.2} speed={0.35} opacity={0.9} color="#ffd97a" noise={0.6} />
      </group>
    );
  }
  if (mood === "neutral") {
    return <Halo color="rgba(240,190,215,0.4)" opacity={0.8} />;
  }
  return <Halo color={mood === "sick" ? "rgba(140,160,170,0.45)" : "rgba(130,170,240,0.45)"} opacity={0.85} />;
}
