/**
 * Reusable lightning bolt VFX — a short jagged tube that travels from `from` to
 * `to` and bursts on arrival, fired whenever `fireKey` changes. Built from meshes
 * (tubes + spheres) so it renders reliably (drei <Line> collapses to zero width).
 * Used by the Fight Club arena; the Crypto Arena has its own inline variant.
 */
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3, AdditiveBlending, CatmullRomCurve3, TubeGeometry, type Mesh } from "three";

const SEGS = 12;
const DURATION = 0.5;

function jaggedPoints(from: Vector3, to: Vector3, ampFrac: number): Vector3[] {
  const dir = new Vector3().subVectors(to, from);
  const len = dir.length() || 1;
  const ndir = dir.clone().normalize();
  let up = new Vector3(0, 1, 0);
  if (Math.abs(ndir.dot(up)) > 0.9) up = new Vector3(1, 0, 0);
  const perp1 = new Vector3().crossVectors(ndir, up).normalize();
  const perp2 = new Vector3().crossVectors(ndir, perp1).normalize();
  const pts: Vector3[] = [];
  for (let i = 0; i <= SEGS; i++) {
    const t = i / SEGS;
    const p = new Vector3().lerpVectors(from, to, t);
    if (i > 0 && i < SEGS) {
      const f = Math.sin(t * Math.PI);
      p.addScaledVector(perp1, (Math.random() - 0.5) * ampFrac * f * len);
      p.addScaledVector(perp2, (Math.random() - 0.5) * ampFrac * f * len);
    }
    pts.push(p);
  }
  return pts;
}

type MatT = { color: { set: (c: string) => void }; opacity: number };

export function LightningBolt({ from, to, color, fireKey }: {
  from: [number, number, number] | null;
  to: [number, number, number] | null;
  color: string;
  fireKey: number;
}) {
  const glow = useRef<Mesh | null>(null);
  const core = useRef<Mesh | null>(null);
  const muzzle = useRef<Mesh | null>(null);
  const impact = useRef<Mesh | null>(null);
  const clock = useRef(0);
  const shot = useRef<{ start: number; from: Vector3; to: Vector3; color: string } | null>(null);

  useEffect(() => {
    if (!from || !to || fireKey <= 0) return;
    shot.current = { start: clock.current, from: new Vector3(...from), to: new Vector3(...to), color };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fireKey]);

  function setTube(mesh: Mesh, pts: Vector3[], radius: number) {
    const geo = new TubeGeometry(new CatmullRomCurve3(pts), SEGS * 2, radius, 6, false);
    mesh.geometry.dispose();
    mesh.geometry = geo;
  }

  useFrame((_s, dt) => {
    clock.current += dt;
    const sh = shot.current;
    const t = sh ? (clock.current - sh.start) / DURATION : 2;
    const active = !!sh && t >= 0 && t <= 1;
    if (glow.current) glow.current.visible = active;
    if (core.current) core.current.visible = active;
    if (muzzle.current) muzzle.current.visible = active && t < 0.35;
    if (impact.current) impact.current.visible = active && t > 0.5;
    if (!active || !sh) return;

    const head = Math.min(1, t / 0.55);
    const tail = Math.max(0, head - 0.4);
    const lead = new Vector3().lerpVectors(sh.from, sh.to, head);
    const back = new Vector3().lerpVectors(sh.from, sh.to, tail);
    const fade = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
    const flick = 0.82 + 0.18 * Math.sin(t * 60);
    const pts = jaggedPoints(back, lead, 0.2 * (1 - t * 0.2));
    if (glow.current) { setTube(glow.current, pts, 0.085); const m = glow.current.material as unknown as MatT; m.color.set(sh.color); m.opacity = 0.5 * fade; }
    if (core.current) { setTube(core.current, pts, 0.03); (core.current.material as unknown as MatT).opacity = 0.98 * fade * flick; }
    if (muzzle.current) {
      muzzle.current.position.copy(sh.from);
      muzzle.current.scale.setScalar(0.32 + 0.14 * Math.abs(Math.sin(t * 55)));
      const m = muzzle.current.material as unknown as MatT; m.color.set(sh.color); m.opacity = 0.85 * fade;
    }
    if (impact.current) {
      impact.current.position.copy(sh.to);
      const it = Math.max(0, (t - 0.5) / 0.5);
      impact.current.scale.setScalar(0.16 + it * 0.5);
      const m = impact.current.material as unknown as MatT; m.color.set(sh.color); m.opacity = 0.45 * (1 - it);
    }
  });

  return (
    <group>
      <mesh ref={glow as never} visible={false}>
        <meshBasicMaterial color={color} transparent opacity={0} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh ref={core as never} visible={false}>
        <meshBasicMaterial color="#ffffff" transparent opacity={0} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh ref={muzzle as never} visible={false}>
        <sphereGeometry args={[1, 14, 14]} />
        <meshBasicMaterial color={color} transparent opacity={0} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh ref={impact as never} visible={false}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial color={color} transparent opacity={0} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  );
}
