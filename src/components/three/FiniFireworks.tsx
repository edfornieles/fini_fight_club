import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { InstancedMesh, Object3D, Color, Vector3, AdditiveBlending } from "three";

/**
 * Happy fireworks VFX — a festive backdrop for the dance / happy emotes.
 * A pool of bursts that each: launch a bright rocket up behind the Fini, then
 * explode into a coloured radial spray that arcs out under gravity and fades.
 * All particles live in one InstancedMesh (per-instance colour, additive glow),
 * placed BEHIND the Fini (negative Z, up high) so it reads as background.
 * Deterministic seeded RNG — no Math.random in render.
 */

const BURSTS = 7;
const PER = 42;                 // particles per burst
const TOTAL = BURSTS * PER;
const RISE = 0.55;              // rocket climb time (s)
const EXPLODE = 1.35;           // explosion lifetime (s)
const GRAV = 2.4;
const COLORS = ["#ff4d8d", "#ffd24a", "#5ad1ff", "#7CFC9A", "#c77dff", "#ff8a3d", "#ffffff"];

function lcg(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

export function FiniFireworks() {
  const ref = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const col = useMemo(() => new Color(), []);

  // Shared explosion pattern: a unit-ish direction + speed + size per particle.
  const parts = useMemo(() => {
    const r = lcg(20240611);
    return Array.from({ length: PER }, () => {
      const u = r() * 2 - 1, th = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      return {
        dir: new Vector3(s * Math.cos(th), u * 0.85 + 0.3, s * Math.sin(th)),
        spd: 0.9 + r() * 1.4,
        size: 0.03 + r() * 0.045,
      };
    });
  }, []);

  // Per-burst state (position, colour, phase clock).
  const bursts = useMemo(() => {
    const r = lcg(7);
    return Array.from({ length: BURSTS }, () => ({
      x: (r() * 2 - 1) * 3,
      z: -1.6 - r() * 1.5,
      y: 2.5 + r() * 1.3,
      color: new Color(COLORS[Math.floor(r() * COLORS.length)]),
      t: r() * (RISE + EXPLODE),
      gap: 0.2 + r() * 0.8,
    }));
  }, []);
  const rnd = useMemo(() => lcg(99), []);

  // Seed the instance colour buffer once so setColorAt works each frame.
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const black = new Color("#000");
    for (let i = 0; i < TOTAL; i++) m.setColorAt(i, black);
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, []);

  useFrame((_s, dt) => {
    const m = ref.current;
    if (!m) return;
    const d = Math.min(dt, 0.05);
    for (let b = 0; b < BURSTS; b++) {
      const B = bursts[b];
      B.t += d;
      const cycle = RISE + EXPLODE + B.gap;
      if (B.t >= cycle) {
        B.t = 0;
        B.x = (rnd() * 2 - 1) * 3;
        B.z = -1.6 - rnd() * 1.5;
        B.y = 2.5 + rnd() * 1.3;
        B.gap = 0.2 + rnd() * 0.8;
        B.color.set(COLORS[Math.floor(rnd() * COLORS.length)]);
      }
      const rising = B.t < RISE;
      for (let p = 0; p < PER; p++) {
        const idx = b * PER + p;
        const P = parts[p];
        let px = 0, py = 0, pz = 0, fade = 0, sc = 0;
        if (rising) {
          // Only the lead particle shows as the climbing rocket; rest hidden.
          if (p === 0) {
            const rt = B.t / RISE;
            px = B.x; py = 0.4 + (B.y - 0.4) * rt; pz = B.z;
            fade = 1; sc = 0.07;
          }
        } else {
          const et = B.t - RISE;
          px = B.x + P.dir.x * P.spd * et;
          py = B.y + P.dir.y * P.spd * et - 0.5 * GRAV * et * et;
          pz = B.z + P.dir.z * P.spd * et;
          const life = et / EXPLODE;          // 0..1
          fade = Math.max(0, 1 - life) ** 1.4; // ease-out fade
          sc = P.size * (0.6 + 0.6 * (1 - life));
        }
        dummy.position.set(px, py, pz);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        m.setMatrixAt(idx, dummy.matrix);
        col.copy(B.color).multiplyScalar(fade); // additive: dim colour ≈ faded
        m.setColorAt(idx, col);
      }
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });

  return (
    <group>
      {/* Faint warm glow on the floor at the Fini's feet (festive light spill). */}
      <mesh position={[0, 0.01, -0.3]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2, 40]} />
        <meshBasicMaterial color="#ffcaa0" transparent opacity={0.1} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <instancedMesh ref={ref} args={[undefined, undefined, TOTAL]} frustumCulled={false}>
        <sphereGeometry args={[1, 6, 6]} />
        <meshBasicMaterial transparent blending={AdditiveBlending} depthWrite={false} toneMapped={false} opacity={1} />
      </instancedMesh>
    </group>
  );
}
