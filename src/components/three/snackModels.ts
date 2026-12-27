/** The battle snacks as little 3D models, all from simple shapes. Each is about 1 tall and centred on the origin. */
import { CapsuleGeometry, CatmullRomCurve3, CylinderGeometry, DoubleSide, Group, LatheGeometry, Mesh, MeshPhysicalMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, type BufferGeometry, type Material } from "three";

type V3 = [number, number, number];
const paint = (color: string, roughness = 0.35, clearcoat = 0.6, glow = 0.1) =>
  new MeshPhysicalMaterial({ color, roughness, clearcoat, clearcoatRoughness: 0.25, emissive: color, emissiveIntensity: glow, side: DoubleSide });
function add(g: Group, geo: BufferGeometry, mat: Material, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0], size: V3 | number = 1) {
  const o = new Mesh(geo, mat);
  o.position.set(...at); o.rotation.set(...turn);
  if (typeof size === "number") o.scale.setScalar(size); else o.scale.set(...size);
  o.castShadow = true;
  g.add(o);
  return o;
}
/** A smooth outline turned on a wheel, given from the bottom up. */
const turned = (pts: [number, number][]) => new LatheGeometry(new CatmullRomCurve3(pts.map(([x, y]) => new Vector3(x, y, 0))).getPoints(48).map((p) => new Vector2(Math.max(0, p.x), p.y)), 48);
const ball = new SphereGeometry(1, 28, 20);
/** A tube whose thickness changes along its length. */
function tapered(path: V3[], thick: (u: number) => number) {
  const curve = new CatmullRomCurve3(path.map((p) => new Vector3(...p))), n = 60, g = new TubeGeometry(curve, n, 1, 24), pos = g.attributes.position, v = new Vector3();
  for (let i = 0; i <= n; i++) { const c = curve.getPointAt(i / n), r = thick(i / n); for (let j = 0; j <= 24; j++) { const k = i * 25 + j; v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c); pos.setXYZ(k, v.x, v.y, v.z); } }
  g.computeVertexNormals();
  return g;
}
const leaf = (long: number, wide: number) => { const g = new SphereGeometry(1, 20, 12); g.translate(1, 0, 0); g.scale(long / 2, 0.028, wide / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) + 0.1 * Math.sin((x / long) * Math.PI) - 0.3 * (x / long) ** 2 * long); } g.computeVertexNormals(); return g; };

const make = {
  berry() {
    const g = new Group(), prof: [number, number][] = [[0, -0.5], [0.1, -0.47], [0.25, -0.31], [0.38, -0.07], [0.42, 0.12], [0.35, 0.27], [0.18, 0.33], [0, 0.33]];
    add(g, turned(prof), paint("#ff3650", 0.22, 1));
    const curve = new CatmullRomCurve3(prof.map(([x, y]) => new Vector3(x, y, 0))), seed = paint("#ffe08a", 0.4);
    for (let row = 0; row < 6; row++) { const p = curve.getPointAt(0.13 + row * 0.115), n = Math.max(4, Math.round(p.x * 26)); for (let i = 0; i < n; i++) { const a = ((i + (row % 2) / 2) / n) * Math.PI * 2; add(g, ball, seed, [Math.cos(a) * p.x, p.y, Math.sin(a) * p.x], [0, -a, 0], [0.012, 0.03, 0.018]); } }
    const green = paint("#48b45a", 0.5, 0.3), l = leaf(0.38, 0.19);
    for (let i = 0; i < 7; i++) add(g, l, green, [0, 0.335, 0], [0, (i * Math.PI * 2) / 7, 0]);
    add(g, tapered([[0, 0.32, 0], [0.01, 0.43, 0], [0.07, 0.52, 0]], (u) => 0.035 + u * 0.012), green);
    return g;
  },
  chili() {
    const g = new Group();
    add(g, tapered([[-0.2, 0.3, 0], [-0.17, 0.1, 0], [-0.04, -0.14, 0], [0.18, -0.32, 0], [0.44, -0.36, 0]], (u) => 0.19 * Math.min(1, 0.72 + u * 2.4) * Math.sqrt(Math.max(0, 1 - u ** 2.2)) + 0.004), paint("#f0301f", 0.16, 1));
    const green = paint("#4fae4a", 0.45, 0.4);
    add(g, ball, green, [-0.2, 0.31, 0], [0, 0, 0.08], [0.175, 0.085, 0.175]);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; add(g, ball, green, [-0.2 + Math.cos(a) * 0.125, 0.255, Math.sin(a) * 0.125], [0, 0, 0], [0.055, 0.075, 0.055]); }
    add(g, tapered([[-0.2, 0.36, 0], [-0.21, 0.46, 0], [-0.32, 0.55, 0]], (u) => 0.038 + u * 0.016), green);
    return g;
  },
  honey() {
    const g = new Group(), amber = paint("#ffb21c", 0.12, 1, 0.22), clay = paint("#d9803f", 0.4, 0.7), wood = paint("#a5683a", 0.7, 0.1);
    add(g, turned([[0, -0.5], [0.22, -0.5], [0.35, -0.42], [0.43, -0.2], [0.4, 0.02], [0.3, 0.14], [0.29, 0.2]]), clay);
    add(g, new TorusGeometry(0.31, 0.05, 16, 48), clay, [0, 0.2, 0], [Math.PI / 2, 0, 0]);
    add(g, ball, amber, [0, 0.2, 0], [0, 0, 0], [0.3, 0.07, 0.3]);
    ([[0.35, 0.2], [1.15, 0.34], [1.9, 0.16], [2.9, 0.26], [4.2, 0.3], [5.4, 0.18]] as const).forEach(([a, long]) => { add(g, new CapsuleGeometry(0.058, long, 8, 18), amber, [Math.cos(a) * 0.36, 0.19 - long / 2, Math.sin(a) * 0.36], [Math.sin(a) * -0.12, 0, Math.cos(a) * 0.12]); });
    add(g, new TorusGeometry(0.325, 0.045, 14, 48), amber, [0, 0.225, 0], [Math.PI / 2, 0, 0]);
    add(g, new CylinderGeometry(0.028, 0.028, 0.55, 16), wood, [0.13, 0.4, 0], [0, 0, -0.35]);
    add(g, ball, wood, [0.225, 0.66, 0], [0, 0, 0], 0.052);
    // A paper label with a little heart on it.
    add(g, ball, paint("#fff4d8", 0.8, 0), [0, -0.23, 0.405], [0.08, 0, 0], [0.17, 0.13, 0.03]);
    const red = paint("#ff6a86", 0.4, 0.4);
    add(g, ball, red, [-0.03, -0.215, 0.438], [0, 0, 0.7], [0.036, 0.055, 0.014]); add(g, ball, red, [0.03, -0.215, 0.438], [0, 0, -0.7], [0.036, 0.055, 0.014]);
    g.scale.setScalar(0.92);
    return g;
  },
  acorn() {
    const g = new Group(), cap = paint("#8a5a34", 0.75, 0.15), knob = paint("#9c6a3f", 0.7, 0.15);
    add(g, turned([[0, -0.52], [0.03, -0.48], [0.1, -0.43], [0.27, -0.28], [0.345, -0.05], [0.33, 0.12], [0, 0.14]]), paint("#dc9445", 0.2, 1));
    add(g, turned([[0, 0.05], [0.33, 0.05], [0.415, 0.1], [0.38, 0.23], [0.24, 0.35], [0, 0.39]]), cap);
    for (let row = 0; row < 5; row++) { const u = row / 5, r = 0.41 * Math.cos(u * 1.35), y = 0.12 + 0.27 * Math.sin(u * 1.45), n = Math.max(5, Math.round(r * 44)); for (let i = 0; i < n; i++) { const a = ((i + (row % 2) / 2) / n) * Math.PI * 2; add(g, ball, knob, [Math.cos(a) * r, y, Math.sin(a) * r], [0, -a, 0], [0.032, 0.048, 0.066]); } }
    add(g, tapered([[0, 0.36, 0], [0.01, 0.45, 0], [0.06, 0.54, 0]], (u) => 0.042 - u * 0.006), cap);
    return g;
  },
};
export type Snack3D = keyof typeof make;
export const SNACK_3D = Object.keys(make) as Snack3D[];
export const snackModel = (kind: Snack3D) => make[kind]();
