import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import { CanvasTexture, type Group, type Mesh, type Sprite } from "three";

/**
 * Gentle, contained mood aura for showcase views (profile hero, home-screen
 * widget). Unlike the environment VFX (sunbeams/rain/storm), this stays close to
 * the Fini and never washes out its colours — it's an emotional "tell":
 *
 *   happy   — warm peach halo, rising hearts, golden sparkles
 *   neutral — a faint soft halo, nothing more
 *   sad     — a little rain cloud bobbing over its head, soft blue drizzle
 *   sick    — the same cloud, greyer, heavier and slower — "under the weather"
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

/** Little puffy cloud over the head with drizzle falling beneath it. */
function RainCloud({ tint, dropColor, heavy }: { tint: string; dropColor: string; heavy: boolean }) {
  const cloud = useRef<Group>(null);
  const dropCount = heavy ? 26 : 18;
  const drops = useMemo(
    () => Array.from({ length: dropCount }, (_, i) => ({
      x: -0.24 + (((i * 0.618) % 1) * 0.48),
      phase: ((i * 53) % 29) / 29,
      len: 0.07 + ((i * 7) % 5) * 0.018,       // varied streak lengths
      speedMul: 0.85 + ((i * 11) % 7) * 0.05,  // slight speed variation
    })),
    [dropCount],
  );
  // Vertical gradient: transparent tail at the top → bright tip at the bottom,
  // so each drop reads as a soft falling streak, not a solid pill.
  const streakTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 4; c.height = 64;
    const g = c.getContext("2d")!;
    const grd = g.createLinearGradient(0, 0, 0, 64);
    grd.addColorStop(0, "rgba(255,255,255,0)");
    grd.addColorStop(0.7, "rgba(255,255,255,0.7)");
    grd.addColorStop(1, "rgba(255,255,255,1)");
    g.fillStyle = grd; g.fillRect(0, 0, 4, 64);
    return new CanvasTexture(c);
  }, []);
  const dropRefs = useRef<(Mesh | null)[]>([]);
  const fallSpeed = heavy ? 0.55 : 0.75;
  const TOP = 1.9, BOTTOM = 1.35; // drizzle stops near the head so it never hides the face
  const CLOUD_Y = 2.03;           // low enough that the top puff stays inside the frame

  // Drops follow the drifting cloud so the rain always falls from it.
  const cloudX = () => cloud.current?.position.x ?? 0.05;

  useFrame((s) => {
    const t = s.clock.elapsedTime;
    if (cloud.current) {
      cloud.current.position.y = CLOUD_Y + Math.sin(t * 1.1) * 0.03;
      cloud.current.position.x = 0.05 + Math.sin(t * 0.5) * 0.04;
    }
    drops.forEach((d, i) => {
      const m = dropRefs.current[i];
      if (!m) return;
      const k = (t * fallSpeed * d.speedMul + d.phase) % 1;
      const y = TOP - k * (TOP - BOTTOM);
      m.position.set(cloudX() + d.x - (TOP - y) * 0.12, y, 0.05); // slant with the wind
      const fadeIn = Math.min(1, k / 0.12), fadeOut = k > 0.8 ? (1 - k) / 0.2 : 1;
      (m.material as any).opacity = 0.8 * fadeIn * fadeOut;
    });
  });

  const puffs: [number, number, number, number][] = [
    [-0.17, 0, 0, 0.145], [0, 0.05, 0, 0.18], [0.17, 0, 0, 0.14], [0.07, -0.04, 0.07, 0.13], [-0.09, -0.04, 0.07, 0.12],
  ];
  return (
    <>
      <group ref={cloud} position={[0.05, CLOUD_Y, 0.05]}>
        {puffs.map(([x, y, z, r], i) => (
          <mesh key={i} position={[x, y, z]}>
            <sphereGeometry args={[r, 20, 16]} />
            <meshStandardMaterial color={tint} roughness={0.9} transparent opacity={0.95} />
          </mesh>
        ))}
      </group>
      {drops.map((d, i) => (
        <mesh key={i} ref={(el) => { dropRefs.current[i] = el; }} rotation={[0, 0, 0.12]}>
          <planeGeometry args={[0.009, d.len]} />
          <meshBasicMaterial map={streakTex} color={dropColor} transparent opacity={0.8} depthWrite={false} toneMapped={false} />
        </mesh>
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
  const heavy = mood === "sick";
  return (
    <group>
      <Halo color={heavy ? "rgba(140,160,170,0.45)" : "rgba(130,170,240,0.45)"} opacity={0.85} />
      <RainCloud tint={heavy ? "#b9c2c6" : "#eef3fb"} dropColor={heavy ? "#7f9fb3" : "#7fb2ff"} heavy={heavy} />
    </group>
  );
}
