import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, type Group, type PointLight } from "three";

/**
 * "Storm" environment VFX — driving wind-blown rain, intense horizontal gusts,
 * and lightning flashes. No cloud: the storm reads from the slanted rain + wind
 * streaks + the lightning, which feels more intense than a cloud overhead. For
 * throwstorm / cloud clips.
 *
 * Drop it into a stage like the other VFX (rain / fireworks / sunbeams).
 */

const lcg = (seed: number) => { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };

const WIND = 0.55;                 // horizontal drift per unit fall (rain slant)
const RAIN_ANGLE = Math.atan(WIND); // tilt the streaks to match their travel

export function FiniStorm() {
  const flash = useRef<PointLight>(null);
  const bolt = useRef<Group>(null);

  const drops = useMemo(() => {
    const r = lcg(424299);
    return Array.from({ length: 64 }, () => ({
      x: (r() - 0.5) * 4.2,
      z: -0.6 + (r() - 0.5) * 2.2,
      speed: 7 + r() * 4,
      phase: r(),
      len: 0.3 + r() * 0.26,
    }));
  }, []);
  const dropRefs = useRef<(Group | null)[]>([]);

  const gusts = useMemo(() => {
    const r = lcg(515151);
    return Array.from({ length: 11 }, () => ({
      y: 0.25 + r() * 2.5,
      z: -0.8 + r() * 1.9,
      len: 0.8 + r() * 1.1,
      speed: 5.5 + r() * 4.5,
      phase: r(),
      thick: 0.014 + r() * 0.022,
      op: 0.12 + r() * 0.2,
    }));
  }, []);
  const gustRefs = useRef<(Group | null)[]>([]);

  useFrame((s) => {
    const t = s.clock.elapsedTime;
    // Lightning: a sharp double-flash every ~3s.
    const cyc = t % 3.0;
    const on = cyc < 0.09 || (cyc > 0.15 && cyc < 0.22);
    if (flash.current) flash.current.intensity = on ? 8 : 0;
    if (bolt.current) bolt.current.visible = on;
    // Wind-blown rain: drops slide +x as they fall (diagonal travel).
    const fall = 4.0;
    drops.forEach((d, i) => {
      const g = dropRefs.current[i];
      if (!g) return;
      const p = (t * d.speed + d.phase * fall) % fall; // distance fallen
      g.position.set(d.x + p * WIND, 3.0 - p, d.z);
    });
    // Intense gusts streaking across.
    const span = 7;
    gusts.forEach((gu, i) => {
      const g = gustRefs.current[i];
      if (!g) return;
      const x = ((t * gu.speed + gu.phase * span) % span) - span / 2;
      g.position.set(x, gu.y, gu.z);
    });
  });

  return (
    <group>
      <ambientLight intensity={0.13} color="#8a96ad" />
      <pointLight ref={flash} position={[0.4, 2.6, 1]} color="#eaf0ff" intensity={0} distance={16} />

      {/* Wet, dark floor pool at the Fini's feet. */}
      <mesh position={[0, 0.008, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.9, 40]} />
        <meshBasicMaterial color="#39424f" transparent opacity={0.22} toneMapped={false} />
      </mesh>

      {/* Lightning bolt — hidden unless flashing. */}
      <group ref={bolt} visible={false} position={[0.5, 1.6, 0.1]} rotation={[0, 0, -0.15]}>
        <mesh><planeGeometry args={[0.14, 2.2]} /><meshBasicMaterial color="#eaf2ff" transparent opacity={0.95} blending={AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
      </group>

      {/* Wind-blown rain (tilted streaks). */}
      {drops.map((d, i) => (
        <group key={i} ref={(el) => { dropRefs.current[i] = el; }} rotation={[0, 0, RAIN_ANGLE]}>
          <mesh>
            <boxGeometry args={[0.014, d.len, 0.014]} />
            <meshBasicMaterial color="#b8c6e0" transparent opacity={0.6} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Intense wind gusts. */}
      {gusts.map((gu, i) => (
        <group key={`g${i}`} ref={(el) => { gustRefs.current[i] = el; }}>
          <mesh>
            <boxGeometry args={[gu.len, gu.thick, gu.thick]} />
            <meshBasicMaterial color="#cfd8ea" transparent opacity={gu.op} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
