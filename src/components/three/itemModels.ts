/**
 * The snacks and moves as little 3D models, all from simple shapes. Each is about 1 tall and centred on the origin.
 * Battles show the snacks themselves; lists show pictures of these, made by scripts/item-icons/shoot.mjs.
 */
import { CapsuleGeometry, CatmullRomCurve3, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, LatheGeometry, Mesh, MeshPhysicalMaterial, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, type BufferGeometry, type Material } from "three";
import { paintedItems } from "./paintedItems";
import type { MoveId, SnackId } from "../../game/dojo/types";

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

/** A flat outline made thick and soft at the edges. */
function puffy(points: [number, number][], deep: number, round: number) {
  const s = new Shape(points.map(([x, y]) => new Vector2(x, y)));
  const g = new ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelSize: round, bevelThickness: round, bevelSegments: 8, curveSegments: 12 });
  g.translate(0, 0, -deep / 2);
  return g;
}
/** Points of a star, with rounded tips and dips. */
const starPoints = (n: number, out: number, inn: number, sharp = 1, turn = 0): [number, number][] =>
  Array.from({ length: 180 }, (_, i) => {
    const a = (i / 180) * Math.PI * 2, wave = (Math.cos(a * n) + 1) / 2, r = inn + (out - inn) * wave ** sharp;
    return [Math.sin(a + turn) * r, Math.cos(a + turn) * r];
  });

export type ItemId = SnackId | MoveId | "picnic";
const make: Record<ItemId, () => Group> = {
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
  chamomile() {
    const g = new Group(), pot = paint("#fdf6e6", 0.25, 1, 0.28), leafy = paint("#7cc48a", 0.4, 0.6), white = paint("#ffffff", 0.5, 0.3, 0.2), yolk = paint("#ffc531", 0.5, 0.3);
    add(g, turned([[0, -0.42], [0.2, -0.42], [0.34, -0.33], [0.41, -0.12], [0.36, 0.08], [0.22, 0.18], [0, 0.2]]), pot);
    add(g, turned([[0.0, 0.17], [0.23, 0.17], [0.235, 0.2], [0.17, 0.26], [0, 0.29]]), leafy);
    add(g, ball, leafy, [0, 0.33, 0], [0, 0, 0], 0.06);
    add(g, tapered([[0.32, -0.14, 0], [0.47, -0.08, 0], [0.52, 0.08, 0], [0.62, 0.17, 0]], (u) => 0.085 - u * 0.035), pot);
    add(g, new TorusGeometry(0.17, 0.042, 16, 40), pot, [-0.43, -0.08, 0], [0, 0, 0], [0.9, 1.1, 1]);
    // Two daisies painted on the side.
    for (const [x, y, k] of [[-0.09, -0.1, 1], [0.15, -0.22, 0.65]] as const) {
      const z = Math.sqrt(Math.max(0, 0.41 ** 2 - x * x)) * (1 - Math.abs(y + 0.12) * 0.25);
      const f = new Group();
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; add(f, ball, white, [Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0], [0, 0, a], [0.052, 0.026, 0.014]); }
      add(f, ball, yolk, [0, 0, 0.008], [0, 0, 0], [0.036, 0.036, 0.02]);
      f.position.set(x, y, z); f.rotation.set(0, Math.asin(x / 0.41), 0); f.scale.setScalar(k * 1.25);
      g.add(f);
    }
    g.position.set(-0.06, 0.04, 0);
    return new Group().add(g);
  },
  lucky_charm() {
    const g = new Group(), gold = paint("#ffc928", 0.16, 1, 0.2);
    add(g, puffy(starPoints(5, 0.4, 0.2, 1.25), 0.06, 0.09), gold);
    // A friendly face.
    const ink = paint("#5b3a10", 0.3, 0.8, 0), pink = paint("#ff9a6b", 0.6, 0.1);
    for (const x of [-0.09, 0.09]) { add(g, ball, ink, [x, 0.03, 0.12], [0, 0, 0], [0.024, 0.036, 0.014]); add(g, ball, pink, [x * 1.75, -0.035, 0.117], [0, 0, 0], [0.034, 0.022, 0.01]); }
    add(g, new TorusGeometry(0.034, 0.0095, 10, 20, Math.PI), ink, [0, -0.012, 0.122], [0, 0, Math.PI]);
    return g;
  },
  fizzy_pop() {
    const g = new Group(), cup = paint("#ff5f8f", 0.25, 1), white = paint("#ffffff", 0.35, 0.8, 0.18), foam = paint("#fff3df", 0.6, 0.3, 0.15), blue = paint("#4cc3ff", 0.3, 0.8);
    add(g, new CylinderGeometry(0.31, 0.225, 0.68, 48, 1), cup, [0, -0.14, 0]);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2, tilt = Math.atan(0.085 / 0.68); const s = new Group(); add(s, ball, white, [0, -0.14, 0.267], [tilt, 0, 0], [0.042, 0.335, 0.012]); s.rotation.y = a; g.add(s); }
    add(g, new TorusGeometry(0.31, 0.035, 16, 48), white, [0, 0.2, 0], [Math.PI / 2, 0, 0]);
    for (const [x, y, z, r] of [[-0.16, 0.24, 0.08, 0.13], [0.03, 0.26, 0.15, 0.14], [0.17, 0.24, 0.0, 0.13], [-0.02, 0.29, -0.08, 0.16], [0.02, 0.22, 0, 0.24]] as const) add(g, ball, foam, [x, y, z], [0, 0, 0], r);
    add(g, tapered([[0.1, 0.2, 0], [0.17, 0.55, 0], [0.19, 0.6, 0], [0.24, 0.63, 0], [0.38, 0.66, 0]], () => 0.036), blue);
    g.scale.setScalar(0.9); g.position.y = -0.06;
    return new Group().add(g);
  },
  shell_up() {
    const g = new Group(), side = [[0, 0.44], [0.12, 0.4], [0.25, 0.345], [0.38, 0.33], [0.385, 0.1], [0.34, -0.12], [0.22, -0.32], [0, -0.46]] as [number, number][];
    const outline = (k: number) => [...side, ...side.slice(1, -1).reverse().map(([x, y]) => [-x, y] as [number, number])].map(([x, y]) => [x * k, y * k] as [number, number]);
    add(g, puffy(outline(0.98), 0.08, 0.06), paint("#f4f7fb", 0.2, 1, 0.1));
    add(g, puffy(outline(0.77), 0.1, 0.05), paint("#4aa8f0", 0.2, 1), [0, 0, 0.045]);
    add(g, puffy(starPoints(5, 0.15, 0.075, 1.25), 0.02, 0.025), paint("#ffd23e", 0.2, 1, 0.2), [0, 0.02, 0.16]);
    return g;
  },
  cheer() {
    const g = new Group(), red = paint("#ff5b57", 0.22, 1), cream = paint("#fff3dc", 0.3, 0.8, 0.15), gold = paint("#ffc531", 0.3, 0.8, 0.2), h = new Group();
    add(h, turned([[0.085, -0.34], [0.1, -0.3], [0.13, -0.12], [0.2, 0.08], [0.34, 0.27]]), red);
    add(h, turned([[0, 0.12], [0.16, 0.14], [0.3, 0.25]]), cream);
    add(h, new TorusGeometry(0.345, 0.04, 16, 48), cream, [0, 0.27, 0], [Math.PI / 2, 0, 0]);
    add(h, ball, cream, [0, -0.35, 0], [0, 0, 0], [0.11, 0.06, 0.11]);
    add(h, new TorusGeometry(0.1, 0.034, 12, 32, Math.PI), cream, [0.13, -0.1, 0], [0, 0, -Math.PI / 2 - 0.25]);
    h.rotation.set(0.25, 0, -1.0); h.position.set(-0.1, -0.07, 0);
    g.add(h);
    for (const [x, y, a] of [[0.24, 0.42, 0.45], [0.42, 0.27, 1.0], [0.49, 0.06, 1.55]] as const) add(g, new CapsuleGeometry(0.03, 0.1, 8, 16), gold, [x, y, 0.1], [0, 0, -a]);
    return g;
  },
  tea_time() {
    const g = new Group(), cup = paint("#fdf6e6", 0.22, 1, 0.28), mint = paint("#79c98c", 0.35, 0.7), tea = paint("#9fcf5a", 0.12, 1, 0.2), steam = paint("#ffffff", 0.7, 0, 0.45);
    add(g, turned([[0, -0.36], [0.13, -0.36], [0.24, -0.29], [0.33, -0.12], [0.36, 0.08]]), cup);
    add(g, new TorusGeometry(0.355, 0.028, 14, 48), mint, [0, 0.08, 0], [Math.PI / 2, 0, 0]);
    add(g, ball, tea, [0, 0.045, 0], [0, 0, 0], [0.34, 0.02, 0.34]);
    add(g, new TorusGeometry(0.12, 0.038, 14, 32), cup, [0.39, -0.1, 0], [0, 0, 0.2]);
    add(g, turned([[0, -0.41], [0.3, -0.41], [0.46, -0.35], [0.47, -0.33], [0.28, -0.37], [0, -0.37]]), mint);
    const l = leaf(0.2, 0.11); add(g, l, mint, [-0.05, 0.07, 0.13], [0, 0.5, 0.25]); add(g, l, mint, [-0.05, 0.07, 0.13], [0, 2.4, 0.25]);
    for (const [x, up] of [[-0.13, 0.2], [0.11, 0.24]] as const) add(g, tapered([[x, up, 0], [x + 0.06, up + 0.1, 0], [x - 0.03, up + 0.2, 0], [x + 0.04, up + 0.3, 0]], (u) => 0.036 * Math.sin(Math.PI * (0.12 + u * 0.82))), steam);
    return g;
  },
  first_bounce() {
    const g = new Group();
    add(g, puffy([[0.1, 0.44], [-0.24, -0.04], [-0.03, -0.04], [-0.1, -0.44], [0.25, 0.09], [0.05, 0.09], [0.22, 0.44]], 0.08, 0.055), paint("#ffcf24", 0.16, 1, 0.25), [0, 0, 0], [0, 0, -0.06]);
    return g;
  },
  tag_back() {
    const g = new Group(), arrow = (color: string, turn: number) => {
      const a = new Group(), mat = paint(color, 0.2, 1);
      add(a, new TorusGeometry(0.31, 0.078, 20, 48, 2.15), mat);
      add(a, ball, mat, [0.31, 0, 0], [0, 0, 0], 0.078);
      const t = 2.15;
      add(a, puffy([[-0.13, 0], [0.13, 0], [0, 0.17]], 0.05, 0.05), mat, [Math.cos(t) * 0.31, Math.sin(t) * 0.31, 0], [0, 0, t]);
      a.rotation.z = turn; g.add(a);
    };
    arrow("#35bfae", 0.35); arrow("#ff8a4c", 0.35 + Math.PI);
    return g;
  },
  counter_pop() {
    const g = new Group();
    const bang = (k: number) => Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2, r = k * (i % 2 ? 0.26 : i % 4 ? 0.38 : 0.47); return [Math.sin(a) * r, Math.cos(a) * r] as [number, number]; });
    add(g, puffy(bang(1), 0.05, 0.035), paint("#ff5a36", 0.22, 1, 0.15));
    add(g, puffy(bang(0.64), 0.06, 0.03), paint("#ffcf2e", 0.2, 1, 0.25), [0, 0, 0.05], [0, 0, 0.12]);
    add(g, puffy(bang(0.3), 0.04, 0.02), paint("#fffbe6", 0.4, 0.6, 0.35), [0, 0, 0.11]);
    return g;
  },
  picnic() {
    const g = new Group(), wicker = paint("#c98a4b", 0.75, 0.15), dark = paint("#a86a32", 0.8, 0.1), cloth = paint("#f2415a", 0.6, 0.2), white = paint("#fff6ea", 0.6, 0.2);
    add(g, turned([[0, -0.42], [0.3, -0.42], [0.36, -0.36], [0.43, -0.12], [0.47, 0.06], [0.43, 0.06], [0, 0.02]]), wicker, [0, 0, 0], [0, 0, 0], [1, 1, 0.78]);
    for (let row = 0; row < 4; row++) { const r = 0.37 + row * 0.027; add(g, new TorusGeometry(r, 0.022, 10, 60), dark, [0, -0.33 + row * 0.12, 0], [Math.PI / 2, 0, 0], [1, 0.78, 1]); }
    // The cloth hangs over the front in soft points, checked red and white.
    add(g, ball, cloth, [0, 0.05, 0], [0, 0, 0], [0.45, 0.13, 0.35]);
    for (let i = 0; i < 7; i++) { const a = ((i - 3) / 7) * Math.PI * 0.95; add(g, ball, i % 2 ? white : cloth, [Math.sin(a) * 0.45, -0.02, Math.cos(a) * 0.35], [0, a, 0], [0.1, 0.13, 0.035]); }
    add(g, tapered([[-0.42, 0.04, 0], [-0.36, 0.34, 0], [0, 0.5, 0], [0.36, 0.34, 0], [0.42, 0.04, 0]], () => 0.036), dark);
    add(g, ball, paint("#ff3650", 0.2, 1), [-0.13, 0.17, 0.06], [0, 0, 0.3], [0.1, 0.12, 0.1]);
    add(g, ball, paint("#ffc83d", 0.3, 0.8), [0.13, 0.17, 0.04], [0, 0, 0], [0.14, 0.09, 0.12]);
    return g;
  },
};
export const ITEM_MODELS = Object.keys(make) as ItemId[];
/** The painted ones come first; the others are still waiting for their turn. */
export const itemModel = (id: ItemId) => (id in paintedItems ? paintedItems[id as keyof typeof paintedItems]() : make[id]());
