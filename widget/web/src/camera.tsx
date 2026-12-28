import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { type PerspectiveCamera, Vector3 } from "three";

/** A wide window shows at least this much of the world from top to bottom, or it would only see a nose. No phone held upright is that wide. */
const TALL = 3.9;

/** Glides the camera. `across` is how much of the world must fit across the screen, so nothing is cut off on a thin phone.
 *  `lift` moves the picture up by that share of the screen, to clear a sheet at the bottom. `eye` is as low as it ever goes. */
export function Camera({ at, look, across, sway = 0.06, lift = 0, eye = 0, snap = false }: { at: [number, number, number]; look: [number, number, number]; across: number; sway?: number; lift?: number; eye?: number; snap?: boolean }) {
  const { size } = useThree(), high = Math.max(at[1], eye);
  const now = useRef<{ p: Vector3; l: Vector3; a: number; up: number } | null>(null);
  useFrame(({ camera, clock }, dt) => {
    const c = camera as PerspectiveCamera, k = snap ? 1 : 1 - Math.exp(-3.4 * Math.min(dt, 0.05));
    if (!now.current) now.current = { p: new Vector3(at[0], high, at[2]), l: new Vector3(...look), a: across, up: lift };
    const n = now.current;
    n.p.lerp(_a.set(at[0], high, at[2]), k);
    n.l.lerp(_b.set(...look), k);
    n.a += (across - n.a) * k;
    n.up += (lift - n.up) * k;
    c.position.copy(n.p);
    c.position.x += Math.sin(clock.elapsedTime * 0.31) * sway;
    c.position.y += Math.sin(clock.elapsedTime * 0.43) * sway * 0.5;
    c.lookAt(n.l);
    const far = n.p.distanceTo(n.l), shape = size.width / size.height, fov = (2 * Math.atan((snap ? n.a / shape : Math.max(TALL, n.a / shape)) / 2 / far) * 180) / Math.PI;
    c.fov = Math.max(18, Math.min(62, fov));
    if (Math.abs(n.up) > 0.001) c.setViewOffset(size.width, size.height, 0, n.up * size.height, size.width, size.height);
    else c.clearViewOffset();
    c.updateProjectionMatrix();
  });
  return null;
}
const _a = new Vector3(), _b = new Vector3();
