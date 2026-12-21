import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { InstancedMesh, Object3D, Vector3, type Mesh, DoubleSide } from "three";

/**
 * Procedural rain VFX for the rain/sick emotes (e.g. "rolling in the rain").
 * Three layers, all primitive + instanced so it's cheap:
 *   1. falling streaks in a column around the Fini
 *   2. expanding ripple rings where drops hit the FLOOR (y≈0)
 *   3. quick droplet pops on the BODY volume — "drops hitting the skin"
 *
 * The rig is ~1.8 units tall, origin at the feet. Deterministic pseudo-random
 * (seeded LCG) so it never touches Math.random in render.
 */

const COL_RADIUS = 1.3;   // rain column radius around the Fini
const TOP = 3.2;          // spawn height
const DROPS = 150;        // falling streaks
const RIPPLES = 10;       // floor splash rings
const BODY_HITS = 9;      // droplets on the body

// Two palettes so the rain reads on either backdrop: pale/glowy on dark stages,
// deeper/opaque blues on light Fini backgrounds (where pale cyan vanishes).
type RainSurface = "light" | "dark";
const PALETTE: Record<RainSurface, {
  drop: string; dropOp: number; ripple: string; rippleOp: number; hit: string; hitOp: number;
}> = {
  dark:  { drop: "#bfe6ff", dropOp: 0.55, ripple: "#cdeeff", rippleOp: 0.6,  hit: "#e6f6ff", hitOp: 0.9 },
  light: { drop: "#2f6db0", dropOp: 0.8,  ripple: "#1f5aa0", rippleOp: 0.75, hit: "#1f5fae", hitOp: 0.9 },
};

// Tiny seeded RNG so positions are stable across renders.
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

export function FiniRain({ surface = "dark" }: { surface?: RainSurface }) {
  const pal = PALETTE[surface];
  const dropsRef = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);

  // Per-drop state: position + fall speed, seeded once.
  const drops = useMemo(() => {
    const r = lcg(1337);
    return Array.from({ length: DROPS }, () => ({
      x: (r() * 2 - 1) * COL_RADIUS,
      z: (r() * 2 - 1) * COL_RADIUS,
      y: r() * TOP,
      v: 6 + r() * 5,
      len: 0.12 + r() * 0.16,
    }));
  }, []);

  // Floor ripple + body-hit pools (refs to individual meshes).
  const ripples = useRef<Mesh[]>([]);
  const rippleState = useMemo(() => {
    const r = lcg(7);
    return Array.from({ length: RIPPLES }, () => ({ t: r(), x: 0, z: 0, dur: 0.7 + r() * 0.5 }));
  }, []);
  const hits = useRef<Mesh[]>([]);
  const hitState = useMemo(() => {
    const r = lcg(99);
    return Array.from({ length: BODY_HITS }, () => ({ t: r(), p: new Vector3(), dur: 0.35 + r() * 0.25 }));
  }, []);
  const rnd = useMemo(() => lcg(2024), []);

  useFrame((_s, dt) => {
    const d = Math.min(dt, 0.05);
    // 1) Falling streaks.
    const im = dropsRef.current;
    if (im) {
      for (let i = 0; i < drops.length; i++) {
        const p = drops[i];
        p.y -= p.v * d;
        if (p.y < 0) {
          p.y = TOP + rnd() * 0.6;
          p.x = (rnd() * 2 - 1) * COL_RADIUS;
          p.z = (rnd() * 2 - 1) * COL_RADIUS;
          // spawn a floor ripple where this drop landed
          const idx = (i % RIPPLES);
          const rs = rippleState[idx];
          if (rs.t >= 1) { rs.t = 0; rs.x = p.x; rs.z = p.z; }
        }
        dummy.position.set(p.x, p.y, p.z);
        dummy.scale.set(1, p.len / 0.18, 1); // base box is 0.18 tall
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
    }
    // 2) Floor ripples — grow + fade.
    for (let i = 0; i < RIPPLES; i++) {
      const rs = rippleState[i];
      const m = ripples.current[i];
      if (!m) continue;
      rs.t += d / rs.dur;
      const a = Math.min(1, rs.t);
      const vis = a < 1;
      m.visible = vis;
      if (vis) {
        const sc = 0.05 + a * 0.5;
        m.position.set(rs.x, 0.015, rs.z);
        m.scale.set(sc, sc, sc);
        const mat = m.material as { opacity: number };
        mat.opacity = (1 - a) * pal.rippleOp;
      }
    }
    // 3) Body-hit droplets — quick pop + fade on the torso/head volume.
    for (let i = 0; i < BODY_HITS; i++) {
      const hs = hitState[i];
      const m = hits.current[i];
      if (!m) continue;
      hs.t += d / hs.dur;
      if (hs.t >= 1) {
        hs.t = 0;
        // random point on the body envelope (feet→head, slim radius)
        const ang = rnd() * Math.PI * 2;
        const rad = 0.18 + rnd() * 0.22;
        hs.p.set(Math.cos(ang) * rad, 0.45 + rnd() * 1.0, Math.sin(ang) * rad * 0.7 + 0.1);
      }
      const a = hs.t;
      m.position.copy(hs.p);
      const sc = 0.03 + a * 0.06;
      m.scale.set(sc, sc, sc);
      const mat = m.material as { opacity: number };
      mat.opacity = (1 - a) * pal.hitOp;
    }
  });

  return (
    <group>
      {/* wet floor sheen at the Fini's feet (y≈0), under the ripples */}
      <mesh position={[0, 0.008, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.7, 40]} />
        <meshBasicMaterial color={pal.ripple} transparent opacity={surface === "light" ? 0.16 : 0.1} toneMapped={false} />
      </mesh>

      {/* falling streaks */}
      <instancedMesh ref={dropsRef} args={[undefined, undefined, DROPS]} frustumCulled={false}>
        <boxGeometry args={[0.012, 0.18, 0.012]} />
        <meshBasicMaterial color={pal.drop} transparent opacity={pal.dropOp} toneMapped={false} />
      </instancedMesh>

      {/* floor ripples */}
      {Array.from({ length: RIPPLES }).map((_, i) => (
        <mesh key={`rip-${i}`} ref={(el) => { if (el) ripples.current[i] = el; }} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <ringGeometry args={[0.7, 1, 20]} />
          <meshBasicMaterial color={pal.ripple} transparent opacity={0} side={DoubleSide} toneMapped={false} />
        </mesh>
      ))}

      {/* body-hit droplets */}
      {Array.from({ length: BODY_HITS }).map((_, i) => (
        <mesh key={`hit-${i}`} ref={(el) => { if (el) hits.current[i] = el; }}>
          <sphereGeometry args={[1, 8, 8]} />
          <meshBasicMaterial color={pal.hit} transparent opacity={0} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}
