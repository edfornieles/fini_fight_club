/** The ball for each sport, and what you hit it with. */
import { CapsuleGeometry, CylinderGeometry, type Object3D, SphereGeometry, TorusGeometry } from "three";
import type { Sport } from "../../../src/components/three/football/sports";
import { ball, football, group, m, skin, soft, tube } from "./props";

const basketball = () => {
  const g = group([0, 0, 0], m(ball(0.24), skin("#f0802f", 0.7))), line = () => skin("#4a2a22", 0.7), k = 0.0075;
  g.add(m(new TorusGeometry(0.2395, k, 6, 48), line()), m(new TorusGeometry(0.2395, k, 6, 48), line(), [0, 0, 0], [Math.PI / 2, 0, 0]));
  for (const s of [-1, 1]) g.add(m(new TorusGeometry(0.2, k, 6, 40), line(), [s * 0.132, 0, 0], [0, Math.PI / 2, 0]));
  return g;
};
/** Long way along x. */
const pigskin = () => {
  const lace = (x: number) => m(new CapsuleGeometry(0.007, 0.05, 4, 8), "#fff8ec", [x, 0.142, 0], [Math.PI / 2, 0, 0]);
  const body = new SphereGeometry(1, 28, 20), at = body.attributes.position; // comes to a point at both ends
  for (let i = 0; i < at.count; i++) { const x = at.getX(i), r = Math.hypot(at.getY(i), at.getZ(i)) || 1, w = (1 - x * x) ** 0.82; at.setXYZ(i, x * 0.265, (at.getY(i) / r) * w * 0.147, (at.getZ(i) / r) * w * 0.147); }
  body.computeVertexNormals();
  const band = (x: number) => { const r = 0.147 * (1 - (x / 0.265) ** 2) ** 0.82; return m(new CylinderGeometry(r + 0.002, r + 0.002, 0.024, 28, 1, true), "#fff8ec", [x, 0, 0], [0, 0, Math.PI / 2]); };
  return group([0, 0, 0], m(body, skin("#9a4f2b", 0.55)), band(-0.16), band(0.16), m(new CapsuleGeometry(0.006, 0.13, 4, 8), "#fff8ec", [0, 0.1455, 0], [0, 0, Math.PI / 2]), ...[-0.055, -0.018, 0.018, 0.055].map(lace));
};
const baseball = () => {
  const seam = [...Array(49)].map((_, i) => { const t = (i / 48) * Math.PI * 2, a = 0.44, x = a * Math.cos(t) + (1 - a) * Math.cos(3 * t), y = a * Math.sin(t) - (1 - a) * Math.sin(3 * t), z = 2 * Math.sqrt(a * (1 - a)) * Math.sin(2 * t), k = 0.1295 / Math.hypot(x, y, z); return [x * k, y * k, z * k] as [number, number, number]; });
  return group([0, 0, 0], m(ball(0.13), skin("#fffdf6", 0.6)), m(tube(0.0062, ...seam), "#e0393e"));
};
const puck = () => group([0, 0, 0], m(new CylinderGeometry(0.135, 0.135, 0.075, 30), skin("#26262d", 0.45)), m(new CylinderGeometry(0.1365, 0.1365, 0.03, 30, 1, true), skin("#3d3d47", 0.8)), m(new CylinderGeometry(0.07, 0.07, 0.077, 24), skin("#34343d", 0.6)));

export type Gear = { ball: () => Object3D; /** Half its height, lying still. */ low: number; tool?: () => Object3D };
export const GEAR: Record<Sport, Gear> = {
  soccer: { ball: () => football(), low: 0.17 },
  gridiron: { ball: pigskin, low: 0.147 },
  basketball: { ball: basketball, low: 0.24 },
  // Both held at the bottom, and pointing up.
  baseball: { ball: baseball, low: 0.13, tool: () => { const wood = skin("#dba262", 0.4); return group([0, 0, 0], m(ball(0.04), wood), m(new CylinderGeometry(0.05, 0.025, 0.42, 14), wood, [0, 0.2, 0]), m(new CylinderGeometry(0.027, 0.029, 0.2, 12), "#33283f", [0, 0.1, 0]), m(new CapsuleGeometry(0.056, 0.34, 6, 16), wood, [0, 0.6, 0])); } },
  hockey: { ball: puck, low: 0.045, tool: () => { const wood = skin("#e8bd7d", 0.45), tape = (y: number) => m(soft(0.05, 0.1, 0.04, 0.012), "#fffdf6", [0, y, 0]); return group([0, 0, 0], m(soft(0.042, 0.86, 0.032, 0.01), wood, [0, 0.4, 0]), tape(0), m(soft(0.1, 0.3, 0.03, 0.012), "#33283f", [0.09, 0.86, 0], [0, 0, -1.2])); } },
};
