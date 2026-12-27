/** Hearts, stars, crumbs and confetti. One pool of little shapes per kind, nothing made while playing. */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, CircleGeometry, Color, DoubleSide, type InstancedMesh, Object3D, PlaneGeometry, Shape, ShapeGeometry, Vector3 } from "three";

export type Kind = "heart" | "star" | "crumb" | "confetti" | "note" | "puff";
export type BurstApi = (kind: Kind, at: Vector3, count: number, power?: number) => void;

const N = 48, KINDS: Kind[] = ["heart", "star", "crumb", "confetti", "note", "puff"];
const COLOURS: Record<Kind, string[]> = {
  heart: ["#ff6f9f", "#ff9cc0", "#ff4f86"], star: ["#ffd84d", "#fff1a8", "#ffb84d"],
  crumb: ["#c98a4b", "#ff6b7d", "#f5cf97"], confetti: ["#ff7eb6", "#ffd84d", "#6fd3ff", "#8be08b", "#b79bff"],
  note: ["#7a5cff", "#ff7eb6", "#ffb347"], puff: ["#ffffff", "#f3f8ff"],
};
function shape(kind: Kind) {
  if (kind === "crumb") return new CircleGeometry(0.5, 6);
  if (kind === "puff") return new CircleGeometry(0.5, 16);
  if (kind === "note") {
    const s = new Shape().absellipse(-0.16, -0.38, 0.24, 0.17, 0, Math.PI * 2, false, 0.35), stem = new Shape();
    stem.moveTo(0, -0.34); stem.lineTo(0.08, -0.34); stem.lineTo(0.08, 0.3); stem.quadraticCurveTo(0.42, 0.2, 0.36, -0.12); stem.quadraticCurveTo(0.6, 0.3, 0.08, 0.62); stem.lineTo(0, 0.62);
    return new ShapeGeometry([s, stem], 10);
  }
  if (kind === "confetti") return new PlaneGeometry(0.6, 1);
  const s = new Shape();
  if (kind === "heart") {
    s.moveTo(0, -0.55);
    s.bezierCurveTo(-0.95, 0.05, -0.55, 0.75, 0, 0.3);
    s.bezierCurveTo(0.55, 0.75, 0.95, 0.05, 0, -0.55);
  } else for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.26 : 0.6, a = (i * Math.PI) / 5;
    s[i ? "lineTo" : "moveTo"](Math.sin(a) * r, Math.cos(a) * r);
  }
  return new ShapeGeometry(s, 8);
}
/** A puff of breath has no edge. */
function breath() {
  const cv = document.createElement("canvas"), g = (cv.width = cv.height = 64, cv.getContext("2d")!), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  [[0, 0.8], [0.4, 0.5], [1, 0]].forEach(([at, a]) => r.addColorStop(at, `rgba(255,255,255,${a})`));
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(cv);
}
const o = new Object3D(), c = new Color();

export const Bursts = forwardRef<BurstApi>(function Bursts(_, api) {
  const meshes = useRef<Partial<Record<Kind, InstancedMesh | null>>>({});
  const shapes = useMemo(() => Object.fromEntries(KINDS.map((k) => [k, shape(k)])) as unknown as Record<Kind, ShapeGeometry>, []);
  const bits = useMemo(() => Object.fromEntries(KINDS.map((k) => [k, Array.from({ length: N }, () => ({ p: new Vector3(), v: new Vector3(), age: 9, life: 1, size: 0, spin: 0 }))])) as Record<Kind, { p: Vector3; v: Vector3; age: number; life: number; size: number; spin: number }[]>, []);
  const turn = useRef(0), soft = useMemo(breath, []);
  useEffect(() => () => soft.dispose(), [soft]);
  useImperativeHandle(api, () => (kind, at, count, power = 1) => {
    const mesh = meshes.current[kind];
    if (!mesh) return;
    for (let i = 0; i < count; i++) {
      const n = turn.current++ % N, b = bits[kind][n], a = Math.random() * Math.PI * 2, r = Math.random();
      b.p.copy(at).add(new Vector3((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.2, 0.1));
      b.v.set(Math.cos(a) * r * 1.5, kind === "heart" || kind === "note" ? 0.9 + Math.random() * 0.9 : kind === "puff" ? (Math.random() - 0.5) * 0.6 : 1.2 + Math.random() * 2.2, 0.3 + Math.random() * 0.5).multiplyScalar(power);
      b.age = 0;
      b.life = kind === "heart" ? 1.3 : kind === "note" ? 1.9 : kind === "puff" ? 0.75 : kind === "confetti" ? 2.6 : 0.85;
      b.size = (kind === "crumb" ? 0.05 : kind === "confetti" ? 0.09 : kind === "note" ? 0.24 : kind === "puff" ? 0.36 : 0.15) * (0.6 + Math.random() * 0.7);
      b.spin = (Math.random() - 0.5) * 9;
      mesh.setColorAt(n, c.set(COLOURS[kind][Math.floor(Math.random() * COLOURS[kind].length)]));
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [bits]);
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    for (const k of KINDS) {
      const mesh = meshes.current[k];
      if (!mesh) continue;
      let any = false;
      bits[k].forEach((b, i) => {
        if (b.age < b.life) {
          any = true;
          b.age += d;
          b.v.y -= (k === "heart" || k === "note" ? -0.1 : k === "puff" ? 0.4 : k === "confetti" ? 2.6 : 6) * d;
          if (k === "confetti") b.v.multiplyScalar(1 - 1.4 * d);
          b.p.addScaledVector(b.v, d);
        }
        const u = b.age / b.life;
        o.position.copy(b.p);
        o.position.x += k === "heart" || k === "note" ? Math.sin(b.age * 5 + i) * 0.05 : 0;
        o.rotation.set(k === "confetti" ? b.age * b.spin : 0, k === "confetti" ? b.age * 3 : 0, k === "heart" || k === "note" ? Math.sin(b.age * 6 + i) * 0.25 : b.age * b.spin);
        o.scale.setScalar(u >= 1 ? 0 : b.size * Math.min(1, u * 9) * (u > 0.7 ? (1 - u) / 0.3 : 1));
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      });
      mesh.visible = any;
      mesh.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <>
      {KINDS.map((k) => (
        <instancedMesh key={k} ref={(m) => void (meshes.current[k] = m)} args={[shapes[k], undefined, N]} frustumCulled={false} raycast={() => null} renderOrder={5}>
          <meshBasicMaterial side={DoubleSide} toneMapped={false} fog={false} {...(k === "puff" ? { map: soft, transparent: true, depthWrite: false } : {})} />
        </instancedMesh>
      ))}
    </>
  );
});
