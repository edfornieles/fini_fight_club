/** What a Fini holds, wears or hides under, so its news can be read from across the room.
 *  Everything is modelled from simple shapes, for a Fini of size 1 standing at rest: every Fini shares one body. */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, LatheGeometry, type Material, Matrix4, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, MeshStandardMaterial, RepeatWrapping, type Object3D, PlaneGeometry, Quaternion, Shape, SphereGeometry, SRGBColorSpace, type SkinnedMesh, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from "three";
import { leafShape, paintLeaf } from "../../../src/components/three/weather/Rain";
import type { FaceName } from "./models";

type V3 = [number, number, number];
/** Which part of the body it moves with. "ground" stays put. */
type On = "ground" | "chest" | "head" | "right" | "left";
type Prop = {
  on: On; /** `team` is its colours, for things that come in them. */ make: (team?: readonly string[]) => Object3D;
  /** Where the paws go, in the prop's own space. */
  left?: V3; right?: V3;
  /** `u` runs from 0 to 1 and starts again: it is how far through its little loop we are. */
  /** Sits this far above the hat, horns or hair at that spot, whichever Fini it is. */
  above?: number;
  tick?: (o: Object3D, u: number, t: number) => void;
};

// ---------------------------------------------------------------- modelling

const mats = new Map<string, Material>();
export function skin(colour: string, rough = 0.6, glow = 0.14): Material {
  const key = `${colour} ${rough} ${glow}`;
  let m = mats.get(key);
  if (!m) mats.set(key, (m = new MeshStandardMaterial({ color: colour, roughness: rough, emissive: colour, emissiveIntensity: glow })));
  return m;
}
export const flat = (colour: string, opacity = 1) => new MeshBasicMaterial({ color: colour, toneMapped: false, transparent: opacity < 1, opacity, side: DoubleSide });
export function m(g: BufferGeometry, mat: Material | string, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0], size: V3 | number = 1) {
  const o = new Mesh(g, typeof mat === "string" ? skin(mat) : mat);
  o.position.set(...at);
  o.rotation.set(...turn);
  if (typeof size === "number") o.scale.setScalar(size); else o.scale.set(...size);
  o.castShadow = true;
  o.raycast = () => {};
  return o;
}
export const group = (at: V3, ...parts: Object3D[]) => {
  const g = new Group();
  g.position.set(...at);
  if (parts.length) g.add(...parts);
  return g;
};
export const ball = (r: number) => new SphereGeometry(r, 28, 20);
/** Turned on a wheel. Points may go up or down: either way the outside is the outside. */
export const lathe = (pts: [number, number][], n = 40) => new LatheGeometry((pts[0][1] > pts[pts.length - 1][1] ? [...pts].reverse() : pts).map(([x, y]) => new Vector2(x, y)), n);
export const rod = (r: number, h: number, r2 = r) => new CylinderGeometry(r, r2, h, 24);
export const ring = (r: number, thick: number, arc = Math.PI * 2) => new TorusGeometry(r, thick, 14, 48, arc);
export const tube = (r: number, ...pts: V3[]) => new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), 40, r, 12);
/** A box with soft edges. */
export function soft(w: number, h: number, d: number, r = Math.min(w, h, d) * 0.35) {
  r = Math.min(r, w / 2, h / 2, d / 2);
  const g = new BoxGeometry(w, h, d, 14, 14, 14), p = g.attributes.position, v = new Vector3(), c = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(clamp(v.x, w / 2 - r), clamp(v.y, h / 2 - r), clamp(v.z, d / 2 - r));
    v.sub(c).normalize().multiplyScalar(r).add(c);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
const clamp = (x: number, by: number) => Math.max(-by, Math.min(by, x));
export function cut(draw: (s: Shape) => void, deep: number, bevel = 0.012) {
  const s = new Shape();
  draw(s);
  const g = new ExtrudeGeometry(s, { depth: deep, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 20 });
  g.translate(0, 0, -deep / 2);
  return g;
}
export const star = (r: number) => (s: Shape) => { for (let i = 0; i < 10; i++) s[i ? "lineTo" : "moveTo"](Math.sin((i * Math.PI) / 5) * (i % 2 ? r * 0.48 : r), Math.cos((i * Math.PI) / 5) * (i % 2 ? r * 0.48 : r)); };
const bolt = (k: number) => (s: Shape) => { s.moveTo(0.02 * k, 0.12 * k); s.lineTo(-0.06 * k, -0.015 * k); s.lineTo(-0.008 * k, -0.015 * k); s.lineTo(-0.025 * k, -0.12 * k); s.lineTo(0.06 * k, 0.025 * k); s.lineTo(0.008 * k, 0.025 * k); };
export function drawn(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export const wobble = (u: number, k = 1) => Math.sin(u * Math.PI * 2 * k);

// ------------------------------------------------------------------- things

export const GOLD = skin("#ffc233", 0.22, 0.24), WOOD = "#b9804e";
export const trophy = () => group([0, 0.36, 0.52],
  m(lathe([[0, 0.02], [0.05, 0.02], [0.17, 0.12], [0.215, 0.25], [0.225, 0.4], [0.24, 0.41], [0.205, 0.41], [0.19, 0.26], [0, 0.12]]), GOLD),
  m(rod(0.028, 0.12), GOLD, [0, -0.03, 0]), m(ball(0.045), GOLD, [0, -0.01, 0]), m(rod(0.09, 0.05, 0.12), GOLD, [0, -0.1, 0]), m(soft(0.28, 0.12, 0.28, 0.03), "#6a4632", [0, -0.18, 0]),
  m(ring(0.1, 0.024, Math.PI * 1.15), GOLD, [0.2, 0.26, 0], [0, 0, -Math.PI * 0.57]), m(ring(0.1, 0.024, Math.PI * 1.15), GOLD, [-0.2, 0.26, 0], [0, Math.PI, -Math.PI * 0.57]),
  m(cut(star(0.085), 0.02), "#fff3c4", [0, 0.27, 0.215], [-0.1, 0, 0]));

const TEAM = ["#e5395c", "#ffffff"];
function scarf(...[a = TEAM[0], b = TEAM[1], c3 = b]: readonly string[]) {
  const stripes = drawn(512, 32, (c) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? b : a; c.fillRect(i * 32, 0, 32, 32); if (i % 2 && c3 !== b) { c.fillStyle = c3; c.fillRect(i * 32 + 11, 0, 10, 32); } } c.fillStyle = "rgba(0,0,0,.05)"; for (let i = 0; i < 512; i += 5) c.fillRect(i, 0, 2, 32); });
  const down = drawn(32, 256, (c) => { for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? b : a; c.fillRect(0, i * 43, 32, 43); if (i % 2 && c3 !== b) { c.fillStyle = c3; c.fillRect(0, i * 43 + 15, 32, 13); } } c.fillStyle = "rgba(0,0,0,.05)"; for (let i = 0; i < 32; i += 4) c.fillRect(i, 0, 1.5, 256); });
  const wool = (map: CanvasTexture) => new MeshStandardMaterial({ map, roughness: 0.95, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.12 });
  const round = m(ring(0.35, 0.085), wool(stripes), [0, 0.615, 0.02], [Math.PI / 2 + 0.12, 0, 0], [1, 0.95, 0.95]);
  const tail = (x: number, long: number, lean: number) => {
    const g = group([x, 0.6, 0.41], m(soft(0.15, long, 0.05, 0.022), wool(down), [0, -long / 2, 0]));
    for (let i = 0; i < 4; i++) g.add(m(new CapsuleGeometry(0.012, 0.05, 4, 8), i % 2 ? b : a, [-0.054 + i * 0.036, -long - 0.02, 0]));
    g.rotation.set(-0.06, 0, lean);
    return g;
  };
  return group([0, 0, 0], round, tail(0.15, 0.36, 0.1), tail(0.05, 0.27, -0.12), m(ball(0.078), wool(stripes), [0.11, 0.6, 0.41], [0, 0, 0], [1.1, 0.9, 0.7]));
}

const mug = (colour = "#5fb7e8") => group([0, 0.41, 0.5],
  m(lathe([[0, -0.14], [0.12, -0.14], [0.14, -0.12], [0.145, 0.13], [0.135, 0.145], [0.122, 0.13], [0.12, 0.09], [0, 0.09]]), skin(colour, 0.3)),
  m(rod(0.12, 0.01), "#7a4a2e", [0, 0.095, 0]), m(soft(0.075, 0.05, 0.075, 0.018), "#fff4f0", [-0.03, 0.115, 0.02], [0.2, 0.5, 0.1]), m(soft(0.065, 0.045, 0.065, 0.018), "#ffd9e3", [0.045, 0.115, -0.01], [0, 1, -0.15]),
  m(cut((s) => { s.moveTo(0, -0.055); s.bezierCurveTo(-0.1, 0.01, -0.05, 0.08, 0, 0.03); s.bezierCurveTo(0.05, 0.08, 0.1, 0.01, 0, -0.055); }, 0.008, 0.004), "#ffffff", [0, 0, 0.146]),
  ...steam(3, 0.2));
/** Curls that rise and fade. */
function steam(n: number, y: number) {
  return Array.from({ length: n }, (_, i) => {
    const o = m(tube(0.016, [0, 0, 0], [0.035, 0.05, 0], [-0.02, 0.1, 0], [0.02, 0.16, 0]), flat("#ffffff", 0.7), [(i - (n - 1) / 2) * 0.075, y, 0]);
    o.name = `steam${i}`;
    o.castShadow = false;
    return o;
  });
}
const steaming = (g: Object3D, u: number) => g.children.forEach((c) => {
  if (!c.name.startsWith("steam")) return;
  const v = (u + Number(c.name.slice(5)) * 0.37) % 1;
  c.position.y = 0.16 + v * 0.16;
  c.scale.set(0.7 + v * 0.7, 0.6 + v * 0.7, 1);
  ((c as Mesh).material as MeshBasicMaterial).opacity = Math.sin(v * Math.PI) * 0.75;
});

function zzz() {
  const z = cut((s) => { s.moveTo(-0.06, 0.07); s.lineTo(0.06, 0.07); s.lineTo(0.06, 0.04); s.lineTo(-0.015, -0.04); s.lineTo(0.06, -0.04); s.lineTo(0.06, -0.07); s.lineTo(-0.06, -0.07); s.lineTo(-0.06, -0.04); s.lineTo(0.015, 0.04); s.lineTo(-0.06, 0.04); }, 0.02, 0.01);
  return group([0.6, 0.95, 0.4], ...[0, 1, 2].map(() => m(z, skin("#ffffff", 0.5, 0.5))));
}
const snoring = (g: Object3D, u: number) => g.children.forEach((c, i) => {
  const v = (u + i / 3) % 1;
  c.position.set(v * 0.28 + Math.sin(v * 7) * 0.03, v * 0.5, 0);
  c.scale.setScalar(Math.max(0.001, (0.5 + v) * Math.min(1, v * 6, (1 - v) * 5)));
  c.rotation.z = -0.15 + Math.sin(v * 6) * 0.2;
});

export const SNOW = skin("#ffffff", 0.85, 0.1);
export const snowman = () => group([0.78, 0, 0.18],
  m(ball(0.23), SNOW, [0, 0.19, 0], [0, 0, 0], [1, 0.9, 1]), m(ball(0.165), SNOW, [0, 0.5, 0]),
  ...[-0.055, 0.055].map((x) => m(ball(0.02), "#2b2430", [x, 0.54, 0.15])), m(new ConeGeometry(0.026, 0.13, 12), "#ff8a3c", [0, 0.5, 0.21], [Math.PI / 2, 0, 0]),
  ...[0.13, 0.22, 0.31].map((y) => m(ball(0.02), "#2b2430", [0, y, y > 0.3 ? 0.19 : 0.225])),
  m(ring(0.125, 0.036), "#45b6a5", [0, 0.375, 0], [Math.PI / 2, 0, 0]), m(soft(0.07, 0.2, 0.035, 0.015), "#45b6a5", [0.06, 0.28, 0.17], [-0.2, 0, 0.15]),
  m(tube(0.014, [0.19, 0.26, 0], [0.31, 0.36, 0.02], [0.39, 0.5, 0.03]), WOOD), m(tube(0.014, [-0.19, 0.26, 0], [-0.28, 0.33, 0.04], [-0.35, 0.44, 0.05]), WOOD),
  m(rod(0.14, 0.018), "#4b4260", [0, 0.635, 0], [0, 0, 0.12]), m(rod(0.09, 0.13, 0.1), "#4b4260", [-0.01, 0.7, 0], [0, 0, 0.12]), m(rod(0.102, 0.03), "#ff7eb6", [-0.004, 0.655, 0], [0, 0, 0.12]));

const shades = () => {
  const lens = cut((s) => { s.moveTo(-0.125, 0.07); s.quadraticCurveTo(0, 0.095, 0.115, 0.07); s.quadraticCurveTo(0.135, -0.04, 0.05, -0.085); s.quadraticCurveTo(-0.11, -0.1, -0.125, 0.07); }, 0.02, 0.012), glass = skin("#2c2140", 0.12, 0.05), frame = skin("#ff5f9e", 0.3);
  const side = (k: number) => [
    m(lens, frame, [k * 0.19, 1.01, 0.375], [0, k * 0.42, 0], [k * 1.16, 1.16, 0.9]), m(lens, glass, [k * 0.193, 1.01, 0.39], [0, k * 0.42, 0], [k, 1, 0.9]),
    m(new PlaneGeometry(0.028, 0.1), flat("#ffffff", 0.75), [k * 0.193 - 0.05, 1.03, k < 0 ? 0.397 : 0.432], [0, k * 0.42, -0.5]), m(tube(0.016, [k * 0.31, 1.05, 0.31], [k * 0.375, 1.055, 0.22], [k * 0.38, 1.05, 0.1]), frame)];
  return group([0, 0, 0], ...side(1), ...side(-1), m(tube(0.016, [-0.08, 1.05, 0.4], [0, 1.075, 0.425], [0.08, 1.05, 0.4]), frame));
};
const lolly = () => group([0, 0, 0], m(rod(0.018, 0.2), "#e8c592", [0, 0.05, 0]),
  m(cut((s) => { s.moveTo(-0.085, 0); s.lineTo(0.085, 0); s.lineTo(0.085, 0.2); s.absarc(0, 0.2, 0.085, 0, Math.PI, false); }, 0.07, 0.02), skin("#ff6f8d", 0.25), [0, 0.13, 0]),
  m(soft(0.2, 0.1, 0.115, 0.02), skin("#ffd257", 0.25), [0, 0.2, 0]), m(soft(0.2, 0.05, 0.116, 0.02), skin("#ffffff", 0.25), [0, 0.27, 0]));

/** Petals or leaves that are really that shape: a sheet that swells, cups and curls, deep where it starts and pale at the tip. */
const leafy = new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: DoubleSide });
function blades(root: string, tip: string, each: { spin: number; long: number; wide: number; out: number; curl: number; from: number; lift?: number }[]) {
  const at: number[] = [], paint: number[] = [], idx: number[] = [], a = new Color(root), b = new Color(tip), c = new Color(), NU = 9, NV = 6;
  each.forEach((e, n) => {
    for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
      const u = i / NU, v = (j / NV) * 2 - 1, w = Math.pow(u, 0.6) * Math.sqrt(Math.max(0, 1 - u ** 3)) * 1.1 * e.wide * v, r = e.from + u * e.long * Math.sin(e.out);
      const z = (e.lift ?? 0) + u * e.long * Math.cos(e.out) - e.curl * u * u * e.long + (v * v - 0.5) * e.wide * 0.35 * (1 - u);
      at.push(r * Math.cos(e.spin) - w * Math.sin(e.spin), r * Math.sin(e.spin) + w * Math.cos(e.spin), z);
      c.lerpColors(a, b, Math.min(1, u * 1.15)).multiplyScalar(1.22 - (n % 2) * 0.05);
      paint.push(c.r, c.g, c.b);
    }
    const o = n * (NU + 1) * (NV + 1);
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const q = o + i * (NV + 1) + j; idx.push(q, q + NV + 1, q + 1, q + 1, q + NV + 1, q + NV + 2); }
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(paint), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return m(g, leafy);
}
export function flower(petal: string, big: number, tall: number, bend = 0) {
  const top: V3 = [bend * tall, tall * (1 - Math.abs(bend) * 0.35), 0], sad = Math.abs(bend), tip = `#${new Color(petal).offsetHSL(0.018, 0.1, 0.03).getHexString()}`;
  const lost = (i: number) => sad > 0.5 && i % 5 === 3; // a poor day costs it a petal or two
  const row = (n: number, long: number, out: number, off: number, lift: number) => Array.from({ length: n }, (_, i) => ({ spin: ((i + off) / n) * 6.283, long: big * long * (0.94 + 0.06 * Math.sin(i * 7.3)), wide: big * 0.235, out: out + 0.08 * Math.sin(i * 4.1), curl: 0.1 + sad * 0.75 * (0.7 + 0.3 * Math.sin(i * 2.7)), from: big * 0.3, lift })).filter((_, i) => !lost(i));
  const head = group(top, blades(petal, tip, row(12, 0.74, 1.4, 0, 0)), m(ball(big * 0.41), "#80502f", [0, 0, 0.01], [0, 0, 0], [1, 1, 0.42]), m(ball(big * 0.27), "#a06a3c", [-big * 0.03, big * 0.03, big * 0.1], [0, 0, 0], [1, 1, 0.36]),
    blades("#3f8f4a", "#7cc45e", Array.from({ length: 8 }, (_, i) => ({ spin: i * 0.785 + 0.2, long: big * 0.5, wide: big * 0.12, out: 1.45, curl: 0.1, from: big * 0.1, lift: -0.03 })))); // the green star behind it
  head.name = "bloom";
  head.rotation.set(-0.12 + sad * 0.55, 0, -bend * 1.6);
  const leaf = (y: number, k: number, long: number) => { const l = blades("#3f8f4a", "#8fd06a", [{ spin: 0, long, wide: long * 0.36, out: 1.15 + sad * 0.4, curl: 0.55 + sad * 0.7, from: 0, lift: 0 }]); l.position.set(bend * y * 0.55, y, 0.01); l.rotation.set(-1.2, 0, k > 0 ? 0.25 : Math.PI - 0.25); return l; };
  const long = Math.min(0.24, 0.1 + tall * 0.12);
  return group([0, 0, 0], m(tube(0.018, [0, 0, 0], [bend * tall * 0.05, tall * 0.5, 0], [bend * tall * 0.45, tall * (0.95 - Math.abs(bend) * 0.1), 0], top), "#4fa257"), leaf(tall * 0.3, 1, long), leaf(tall * 0.44, -1, long * 0.92), ...(tall > 1 ? [leaf(tall * 0.62, 1, long * 0.8), leaf(tall * 0.2, -1, long * 1.1)] : []), head);
}
/** The flower of the money garden: six petals that make one cup. `open` 0 is a bud and 1 is wide open; `bend` hangs its head to the side. */
function tulip(big: number, tall: number, bend = 0, open = 0.8) {
  const at: number[] = [], paint: number[] = [], idx: number[] = [], deep = new Color("#f4557f"), pale = new Color("#ff8aa6"), c = new Color(), NU = 10, NV = 8, long = big * 1.9;
  for (let n = 0; n < 6; n++) {
    for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
      const u = i / NU, w = (j / NV) * 2 - 1, a = (n / 3 + (n > 2 ? 1 / 6 : 0)) * Math.PI * 2 + w * 1.02 * Math.sqrt(Math.max(0, 1 - u ** 3.5));
      const r = long * (0.36 * Math.sin(Math.PI * Math.min(u * 0.84 + 0.06, 1) ** 0.72) + (open - 0.62) * 0.3 * u ** 3) * (n > 2 ? 0.93 : 1);
      at.push(Math.cos(a) * r, long * u * (n > 2 ? 0.96 : 1), Math.sin(a) * r);
      c.lerpColors(deep, pale, Math.min(1, u * 1.5)).multiplyScalar(n > 2 ? 1.08 : 1.2);
      paint.push(c.r, c.g, c.b);
    }
    const o = n * (NU + 1) * (NV + 1);
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const q = o + i * (NV + 1) + j; idx.push(q, q + NV + 1, q + 1, q + 1, q + NV + 1, q + NV + 2); }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(paint), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const top: V3 = [bend * tall * 0.5, tall * (1 - Math.abs(bend) * 0.16), 0], head = group(top, m(g, leafy));
  head.name = "bloom";
  head.rotation.set(0.12, 0, -bend * 1.5);
  const leaf = (k: number, y: number, size: number) => { const l = blades("#4fa24f", "#9ad672", [{ spin: 0, long: size, wide: size * 0.17, out: 1.2, curl: 0.35, from: 0, lift: 0 }]); l.position.set(k * 0.01, y, 0.02); l.rotation.set(-0.5, 0, Math.PI / 2 - k * 0.42); return l; };
  return group([0, 0, 0], m(tube(0.017, [0, 0, 0], [0, tall * 0.4, 0], [bend * tall * 0.16, tall * 0.8, 0], top), "#63b257"), leaf(1, 0.01, Math.min(0.62, tall * 0.62)), leaf(-1, 0, Math.min(0.5, tall * 0.5)), head);
}
const nodding = (g: Object3D, u: number) => { g.rotation.z = wobble(u) * 0.05; };
const pot = (...grown: Object3D[]) => group([0, 0.33, 0.5],
  m(lathe([[0, -0.13], [0.11, -0.13], [0.155, 0.08], [0.18, 0.08], [0.185, 0.14], [0.15, 0.145], [0.14, 0.1], [0, 0.1]]), "#e07a4b"), m(rod(0.145, 0.02), "#6b452f", [0, 0.11, 0]), ...grown.map((o) => { o.position.y = 0.11; return o; }));
const can = () => group([0, 0, 0],
  m(lathe([[0, -0.12], [0.13, -0.12], [0.14, 0.09], [0.1, 0.11], [0, 0.11]]), skin("#46b7c9", 0.35)), m(ring(0.11, 0.02, Math.PI), skin("#46b7c9", 0.35), [0, 0.09, 0]),
  m(tube(0.026, [-0.12, -0.06, 0], [-0.22, 0, 0], [-0.31, 0.12, 0]), skin("#46b7c9", 0.35)), m(rod(0.055, 0.035, 0.025), skin("#46b7c9", 0.35), [-0.325, 0.14, 0], [0, 0, 0.85]));

export const lantern = () => group([0, 0, 0], m(ring(0.075, 0.012, Math.PI), "#5a4a63", [0, 0, 0]), m(new ConeGeometry(0.13, 0.08, 6), "#5a4a63", [0, -0.05, 0]), m(rod(0.1, 0.2), flat("#ffe39a", 0.55), [0, -0.19, 0]),
  m(ball(0.055), flat("#fff6d2"), [0, -0.2, 0], [0, 0, 0], [0.8, 1.2, 0.8]), ...[0, 1, 2, 3, 4, 5].map((i) => m(rod(0.01, 0.2), "#5a4a63", [Math.cos(i * 1.047) * 0.105, -0.19, Math.sin(i * 1.047) * 0.105])), m(rod(0.12, 0.035), "#5a4a63", [0, -0.3, 0]), glow(0.5, "#ffd97a"));
function glow(size: number, colour: string) {
  const map = drawn(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, "rgba(255,255,255,.75)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const o = m(new PlaneGeometry(size, size), new MeshBasicMaterial({ map, color: colour, transparent: true, depthWrite: false, toneMapped: false }), [0, -0.19, 0.13]);
  o.castShadow = false;
  return o;
}

/** Its lolly. The top is called "bite", so that can go. */
export const iceLolly = () => {
  const top = m(cut((s) => { s.moveTo(-0.085, 0); s.lineTo(0.085, 0); s.absarc(0, 0.03, 0.085, 0, Math.PI, false); }, 0.07, 0.02), skin("#fff0a8", 0.25), [0, 0.3, 0]);
  top.name = "bite";
  return group([0, 0, 0], m(rod(0.018, 0.2), "#e8c592", [0, 0.05, 0]), m(cut((s) => { s.moveTo(-0.085, 0); s.lineTo(0.085, 0); s.lineTo(0.085, 0.09); s.lineTo(-0.085, 0.09); }, 0.07, 0.02), skin("#ff6f8d", 0.25), [0, 0.12, 0]),
    m(cut((s) => { s.moveTo(-0.085, 0); s.lineTo(0.085, 0); s.lineTo(0.085, 0.07); s.quadraticCurveTo(0.04, 0.045, 0, 0.07); s.quadraticCurveTo(-0.04, 0.045, -0.085, 0.07); }, 0.07, 0.02), skin("#ffb14e", 0.25), [0, 0.22, 0]), top);
};
/** A round paper fan with a sun on it. */
export const paperFan = () => group([0, 0, 0], m(rod(0.015, 0.24), WOOD, [0, 0.04, 0]), m(cut((s) => { s.absarc(0, 0, 0.17, 0, Math.PI * 2, false); }, 0.006, 0.006), "#fff6dc", [0, 0.29, 0]),
  m(cut((s) => { s.absarc(0, 0, 0.075, 0, Math.PI * 2, false); }, 0.004, 0.002), "#ff8f6b", [0, 0.29, 0.012]), m(ring(0.17, 0.011), "#ff8f6b", [0, 0.29, 0]),
  ...Array.from({ length: 10 }, (_, i) => m(soft(0.014, 0.04, 0.006, 0.003), "#ff8f6b", [Math.sin(i * 0.6283) * 0.115, 0.29 + Math.cos(i * 0.6283) * 0.115, 0.012], [0, 0, -i * 0.6283])));

/** A kite on a short string, for the widget's pictures. */
const kite = () => group([0, 0, 0], m(tube(0.008, [0, 0, 0], [0.1, 0.2, 0], [0.2, 0.52, 0]), "#ffffff"),
  m(cut((s) => { s.moveTo(0, 0.22); s.lineTo(0.18, 0.06); s.lineTo(0, -0.24); s.lineTo(-0.18, 0.06); }, 0.02, 0.012), "#ff8fb4", [0.24, 0.64, 0], [0, 0, -0.35]),
  m(cut((s) => { s.moveTo(0, 0.13); s.lineTo(0.1, 0.05); s.lineTo(0, -0.14); s.lineTo(-0.1, 0.05); }, 0.02, 0.008), "#ffe07a", [0.24, 0.64, 0.02], [0, 0, -0.35]),
  m(tube(0.012, [0.15, 0.42, 0], [0.28, 0.36, 0], [0.36, 0.42, 0], [0.48, 0.34, 0]), "#8fd0ff"));

export const football = () => {
  const g = group([0, 0, 0], m(ball(0.2), skin("#ffffff", 0.35)));
  const t = (1 + Math.sqrt(5)) / 2;
  for (const [x, y, z] of [[0, 1, t], [0, 1, -t], [0, -1, t], [0, -1, -t], [1, t, 0], [-1, t, 0], [1, -t, 0], [-1, -t, 0], [t, 0, 1], [-t, 0, 1], [t, 0, -1], [-t, 0, -1]]) {
    const n = new Vector3(x, y, z).normalize(), o = m(new CircleGeometry(0.075, 5), new MeshStandardMaterial({ color: "#2f2838", roughness: 0.4, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }), [n.x * 0.193, n.y * 0.193, n.z * 0.193]);
    o.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), n);
    const cap = new SphereGeometry(0.2025, 5, 2, 0, Math.PI * 2, 0, 0.37);
    o.geometry = cap;
    o.position.set(0, 0, 0);
    o.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), n);
    g.add(o);
  }
  return g;
};
const gamepad = () => {
  const body = cut((s) => { s.moveTo(-0.13, 0.085); s.lineTo(0.13, 0.085); s.bezierCurveTo(0.25, 0.1, 0.3, -0.12, 0.23, -0.13); s.bezierCurveTo(0.17, -0.14, 0.15, -0.05, 0.09, -0.045); s.lineTo(-0.09, -0.045); s.bezierCurveTo(-0.15, -0.05, -0.17, -0.14, -0.23, -0.13); s.bezierCurveTo(-0.3, -0.12, -0.25, 0.1, -0.13, 0.085); }, 0.055, 0.022);
  return group([0, 0.47, 0.53], m(body, skin("#6a5cf0", 0.35)), m(soft(0.075, 0.026, 0.02, 0.008), "#ffffff", [-0.145, 0.03, 0.055]), m(soft(0.026, 0.075, 0.02, 0.008), "#ffffff", [-0.145, 0.03, 0.055]),
    ...([["#ff6f9f", 0.145, 0.06], ["#ffd84d", 0.178, 0.028], ["#6fe0a8", 0.112, 0.028], ["#6fd3ff", 0.145, -0.004]] as const).map(([c, x, y]) => m(ball(0.017), skin(c, 0.3, 0.35), [x, y, 0.055])), ...[-0.055, 0.055].map((x) => m(rod(0.026, 0.03), "#3b3270", [x, -0.012, 0.06], [Math.PI / 2, 0, 0])));
};
export const knight = (mat: Material) => group([0, 0.3, 0.5],
  m(cut((s) => { s.moveTo(-0.11, -0.1); s.quadraticCurveTo(-0.09, 0.08, -0.03, 0.14); s.quadraticCurveTo(-0.1, 0.13, -0.15, 0.1); s.quadraticCurveTo(-0.215, 0.12, -0.2, 0.18); s.quadraticCurveTo(-0.15, 0.27, -0.08, 0.32); s.lineTo(-0.05, 0.4); s.lineTo(0, 0.34); s.bezierCurveTo(0.14, 0.31, 0.17, 0.1, 0.12, -0.1); }, 0.1, 0.03), mat),
  m(ball(0.018), "#3a2f22", [-0.075, 0.24, 0.085]), m(tube(0.02, [0.03, 0.36, 0], [0.13, 0.28, 0], [0.17, 0.12, 0], [0.155, 0, 0]), mat, [0, 0, 0], [0, 0, 0], [1, 1, 2.6]), m(rod(0.17, 0.05, 0.2), mat, [0, -0.13, 0]), m(rod(0.21, 0.05), mat, [0, -0.18, 0]));
const pawn = () => group([0, 0.32, 0.48], m(lathe([[0, 0.12], [0.05, 0.1], [0.055, 0.02], [0.12, -0.12], [0.16, -0.14], [0.16, -0.19], [0, -0.19]]), skin("#f3e6cf", 0.4)), m(rod(0.09, 0.025), skin("#f3e6cf", 0.4), [0, 0.1, 0]), m(ball(0.09), skin("#f3e6cf", 0.4), [0, 0.19, 0]));

export function battery(level: number, colour: string, charging = false) {
  const g = group([0, 0.41, 0.5], m(new CapsuleGeometry(0.17, 0.2, 10, 30), skin("#fdfbff", 0.35), [0, 0, 0], [0, 0, 0], [1, 1, 0.86]), m(rod(0.065, 0.06), skin("#b9b3c9", 0.3), [0, 0.29, 0]),
    ...[0, 1, 2].map((i) => m(soft(0.22, 0.085, 0.05, 0.022), i < level ? skin(colour, 0.3, 0.45) : skin("#d9d3e6", 0.6), [0, -0.12 + i * 0.105, 0.135])));
  if (charging) g.add(m(cut(bolt(1.35), 0.03), skin("#ffd22e", 0.25, 0.5), [0, 0, 0.19]), m(tube(0.018, [0, -0.2, 0], [0.06, -0.36, 0.06], [0.42, -0.385, 0.02], [0.75, -0.385, -0.1]), "#5a4a63"));
  return g;
}
export function balloons() {
  const g = group([0, 0, 0]);
  ([["#ff6f9f", -0.42, 1.16, 0.05], ["#ffd24d", -0.08, 1.34, 0], ["#6fc8ff", -0.3, 1.52, -0.05]] as const).forEach(([c, x, y, z]) => g.add(
    m(lathe([[0, -0.21], [0.03, -0.2], [0.11, -0.12], [0.165, 0], [0.165, 0.07], [0.12, 0.155], [0.05, 0.19], [0, 0.195]]), skin(c, 0.18, 0.22), [x, y, z]), m(new ConeGeometry(0.03, 0.04, 10), skin(c, 0.3), [x, y - 0.215, z]),
    m(ball(0.03), flat("#ffffff", 0.7), [x - 0.07, y + 0.09, z + 0.12], [0, 0, 0.6], [0.7, 1.3, 0.4]), m(tube(0.006, [x, y - 0.22, z], [x * 0.6, y * 0.5, z * 0.4], [0, 0, 0]), "#ffffff")));
  return g;
}
const suitcase = () => group([0, 0.32, 0.5], m(soft(0.52, 0.36, 0.17, 0.05), skin("#e9785b", 0.5)), ...[-0.15, 0.15].map((x) => m(soft(0.055, 0.375, 0.185, 0.02), "#7a4a36", [x, 0, 0])), m(ring(0.075, 0.018, Math.PI), "#7a4a36", [0, 0.17, 0]),
  m(cut(star(0.055), 0.01, 0.004), "#ffd84d", [0, 0.02, 0.09]), m(ball(0.035), "#ff7eb6", [-0.045, -0.09, 0.075], [0, 0, 0], [1, 1, 0.3]), m(ball(0.03), "#7fdcff", [0.06, 0.1, 0.075], [0, 0, 0], [1, 1, 0.3]), m(soft(0.12, 0.05, 0.12, 0.02), "#6fd3ff", [0.19, 0.18, 0], [0.2, 0, -0.2]));
export function cake() {
  const g = group([0, 0.3, 0.52], m(rod(0.25, 0.19), "#f7c98f", [0, -0.04, 0]), m(lathe([[0, 0.1], [0.24, 0.1], [0.268, 0.07], [0.268, 0], [0, 0]]), skin("#ff9ccb", 0.35), [0, 0, 0]), m(rod(0.33, 0.02), skin("#ffffff", 0.3), [0, -0.14, 0]));
  for (let i = 0; i < 11; i++) g.add(m(ball(0.034), skin("#ff9ccb", 0.35), [Math.cos(i * 0.571) * 0.252, -0.005 - (i % 3) * 0.022, Math.sin(i * 0.571) * 0.252], [0, 0, 0], [1, 1.5, 0.6]));
  [["#6fd3ff", -0.11, 0.03], ["#ffd84d", 0, 0.09], ["#8be08b", 0.11, 0.03]].forEach(([c, x, z]) => {
    const flame = m(ball(0.026), flat("#ffb52e"), [x as number, 0.27, z as number], [0, 0, 0], [0.8, 1.6, 0.8]);
    flame.name = "flame";
    g.add(m(rod(0.016, 0.12), c as string, [x as number, 0.16, z as number]), flame);
  });
  for (let i = 0; i < 10; i++) g.add(m(ball(0.014), ["#fff", "#ffd84d", "#6fd3ff"][i % 3], [Math.cos(i * 2.4) * 0.18, 0.103, Math.sin(i * 2.4) * 0.18]));
  return g;
}
export const burning = (g: Object3D, u: number) => g.children.forEach((c, i) => { if (c.name === "flame") c.scale.y = 1.6 + wobble(u * 2 + i * 0.3) * 0.35; });
const partyHat = () => group([0.16, 0, 0.08], m(new ConeGeometry(0.13, 0.3, 26), new MeshStandardMaterial({ roughness: 0.6, emissive: "#ffffff", emissiveIntensity: 0.1, ...dots() }), [0, 0.12, 0]), m(ball(0.05), "#ffd84d", [0, 0.28, 0]));
function dots() {
  const map = drawn(256, 128, (c) => { c.fillStyle = "#6a5cf0"; c.fillRect(0, 0, 256, 128); for (let i = 0; i < 24; i++) { c.fillStyle = ["#ffd84d", "#ff8fbd", "#ffffff"][i % 3]; c.beginPath(); c.arc((i % 8) * 32 + (Math.floor(i / 8) % 2) * 16 + 8, 24 + Math.floor(i / 8) * 38, 8, 0, 7); c.fill(); } });
  return { map, emissiveMap: map };
}
const strawberry = () => group([0, 0.62, 0.54], m(lathe([[0, -0.2], [0.05, -0.185], [0.11, -0.12], [0.16, -0.02], [0.175, 0.06], [0.15, 0.13], [0.08, 0.165], [0, 0.17]]), skin("#ff4d6a", 0.35)),
  ...Array.from({ length: 16 }, (_, i) => { const a = i * 2.4, y = 0.1 - (i / 16) * 0.24, r = 0.172 - Math.max(0, 0.02 - y) * 0.62; return m(ball(1), "#ffe9a3", [Math.cos(a) * r, y, Math.sin(a) * r], [0, 0, 0], [0.011, 0.017, 0.011]); }),
  ...Array.from({ length: 6 }, (_, i) => m(ball(1), "#58b368", [Math.cos(i * 1.047) * 0.07, 0.17, Math.sin(i * 1.047) * 0.07], [0, -i * 1.047, -0.25], [0.085, 0.016, 0.036])));
function leaf() {
  const map = paintLeaf(), top = m(leafShape(), new MeshLambertMaterial({ map, emissiveMap: map, emissive: "#6f8f62", side: DoubleSide }), [0.42, 1.02, -0.05], [-0.13, 0.12, -0.05], 0.92);
  return group([0, 0, 0], top, m(tube(0.021, [-0.02, -0.16, 0], [0, 0, 0], [-0.03, 0.42, 0], [0.12, 0.84, -0.03], [0.42, 1.02, -0.05]), "#8dbf58"));
}

export const parcel = () => group([0, 0.4, 0.5], m(soft(0.36, 0.3, 0.3, 0.035), "#ffd7a1"), m(soft(0.375, 0.09, 0.313, 0.03), skin("#ff5f9e", 0.35), [0, 0.105, 0]), m(soft(0.06, 0.31, 0.313, 0.02), skin("#ff5f9e", 0.35)),
  ...[-1, 1].map((k) => m(ring(0.062, 0.02), skin("#ff5f9e", 0.35), [k * 0.065, 0.2, 0], [0, 0, k * 0.5], [1.15, 0.75, 1])), m(ball(0.032), skin("#ff5f9e", 0.35), [0, 0.17, 0]));
/** For watching other people's drama. */
const popcorn = () => {
  const stripes = drawn(256, 64, (c) => { for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? "#ffffff" : "#ef5a5a"; c.fillRect(i * 21.34, 0, 22, 64); } });
  const card = new MeshStandardMaterial({ map: stripes, roughness: 0.7, emissiveMap: stripes, emissive: "#ffffff", emissiveIntensity: 0.14, side: DoubleSide });
  return group([0, 0.4, 0.5], m(new CylinderGeometry(0.2, 0.145, 0.27, 32, 1, true), card), m(rod(0.185, 0.02), "#ffe9a8", [0, 0.11, 0]),
    ...Array.from({ length: 16 }, (_, i) => m(ball(1), i % 3 ? "#fff3c9" : "#ffdf86", [Math.cos(i * 2.4) * 0.042 * Math.sqrt(i), 0.17 - i * 0.0035, Math.sin(i * 2.4) * 0.042 * Math.sqrt(i)], [i, i * 2, 0], [0.058, 0.046, 0.052])));
};

/** A letter somebody sent, shut with a heart. */
export const loveLetter = () => group([0, 0.42, 0.52], m(soft(0.5, 0.34, 0.035, 0.015), skin("#fff4ec", 0.6)),
  m(cut((s) => { s.moveTo(-0.24, 0.16); s.lineTo(0.24, 0.16); s.lineTo(0, -0.035); }, 0.012, 0.008), skin("#ffc3d6", 0.5), [0, 0, 0.02]),
  m(cut((s) => { s.moveTo(0, -0.075); s.bezierCurveTo(-0.135, 0.015, -0.068, 0.11, 0, 0.042); s.bezierCurveTo(0.068, 0.11, 0.135, 0.015, 0, -0.075); }, 0.02, 0.012), skin("#ff3f78", 0.3, 0.35), [0, -0.025, 0.045]));
/** A red envelope for Lunar New Year. The gold is a plain blossom, not writing. */
export const redEnvelope = () => group([0, 0.44, 0.52], m(soft(0.32, 0.46, 0.035, 0.015), skin("#e5263a", 0.4, 0.22)), m(soft(0.33, 0.02, 0.042, 0.006), GOLD, [0, 0.12, 0]),
  ...[0, 1, 2, 3, 4].map((i) => m(ball(1), GOLD, [Math.sin(i * 1.2566) * 0.055, -0.05 + Math.cos(i * 1.2566) * 0.055, 0.022], [0, 0, 0], [0.036, 0.036, 0.014])), m(ball(1), "#fff3c4", [0, -0.05, 0.03], [0, 0, 0], [0.02, 0.02, 0.012]));
/** Carnival feathers, standing up behind the head. */
const plumes = () => {
  const feather = cut((s) => { s.moveTo(0, 0); s.bezierCurveTo(-0.13, 0.16, -0.11, 0.4, 0, 0.52); s.bezierCurveTo(0.11, 0.4, 0.13, 0.16, 0, 0); }, 0.016, 0.01), paint = ["#ff4f9a", "#ffce3a", "#22c3a6", "#7a5cf0", "#22c3a6", "#ffce3a", "#ff4f9a"];
  return group([0, 0, -0.16], ...paint.map((c, i) => { const a = (i - 3) * 0.36; return group([Math.sin(a) * 0.2, Math.cos(a) * 0.12 - 0.12, -Math.abs(i - 3) * 0.022], Object.assign(m(feather, skin(c, 0.55, 0.25)), { name: `plume${i}` }), m(ball(0.035), GOLD, [Math.sin(a) * 0.4, Math.cos(a) * 0.4, 0.03])).rotateZ(0); }));
};
const swaying = (g: Object3D, u: number) => g.children.forEach((c, i) => { const f = c.getObjectByName(`plume${i}`); if (f) f.rotation.z = -(i - 3) * 0.36 + wobble(u * 2 + i * 0.12) * 0.05; });

/** A lit candle, held in both paws. */
export const candle = () => group([0, 0.4, 0.52], m(rod(0.075, 0.3), skin("#fff6e6", 0.6, 0.22)), m(lathe([[0, 0], [0.13, 0], [0.16, 0.035], [0.15, 0.045], [0, 0.02]]), skin("#ffcf6a", 0.35), [0, -0.17, 0]), m(rod(0.008, 0.05), "#5a4a63", [0, 0.17, 0]),
  Object.assign(group([0, 0.19, 0], m(lathe([[0, -0.01], [0.045, 0.03], [0.052, 0.065], [0.03, 0.125], [0, 0.18]]), flat("#ffae2e")), m(lathe([[0, 0], [0.024, 0.025], [0.027, 0.05], [0, 0.105]]), flat("#fff3b8"), [0, 0, 0.034])), { name: "flame" }));
const lit = (g: Object3D, u: number) => { const f = g.getObjectByName("flame"); if (f) { f.scale.set(1 + wobble(u * 3) * 0.05, 1 + wobble(u * 2 + 0.2) * 0.1, 1); f.rotation.z = wobble(u) * 0.09; } };
/** A heart in the colours of Cuba's flag. */
const heartWith = (paint: (c: CanvasRenderingContext2D) => void) => {
  const flag = drawn(256, 256, paint);
  flag.wrapS = flag.wrapT = RepeatWrapping;
  flag.repeat.set(1 / 0.5, 1 / 0.5); // the shape's own measurements, 0.5 across
  flag.offset.set(0.5, 0.5);
  const shape = cut((s) => { s.moveTo(0, -0.23); s.bezierCurveTo(-0.4, 0.04, -0.2, 0.33, 0, 0.13); s.bezierCurveTo(0.2, 0.33, 0.4, 0.04, 0, -0.23); }, 0.06, 0.028);
  return group([0, 0.42, 0.54], m(shape, new MeshStandardMaterial({ map: flag, roughness: 0.45, emissiveMap: flag, emissive: "#ffffff", emissiveIntensity: 0.18 })));
};
export const heartForCuba = () => heartWith((c) => {
  for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? "#ffffff" : "#1d4fb8"; c.fillRect(0, 26 + i * 41, 256, 42); }
  c.fillStyle = "#1d4fb8"; c.fillRect(0, 0, 256, 27); c.fillRect(0, 230, 256, 26);
  c.fillStyle = "#d8202f"; c.beginPath(); c.moveTo(0, 0); c.lineTo(150, 122); c.lineTo(0, 246); c.fill();
  c.fillStyle = "#ffffff"; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 12 : 31, a = (i * Math.PI) / 5; c.lineTo(66 + Math.sin(a) * r, 112 - Math.cos(a) * r); } c.fill();
});
/** A heart in stripes, for the trans flag. */
const heartForTrans = () => heartWith((c) => {
  const bands = ["#4fc3f0", "#ff9fbb", "#ffffff", "#ff9fbb", "#4fc3f0"];
  c.fillStyle = bands[0]; c.fillRect(0, 0, 256, 256);
  bands.forEach((b, i) => { c.fillStyle = b; c.fillRect(0, 26 + i * 41, 256, 42); });
});
/** Two stars on springs, for going to space in. */
const boppers = () => group([0, 0, 0.05], ...[-1, 1].flatMap((k) => [m(tube(0.018, [k * 0.1, -0.06, 0], [k * 0.2, 0.12, 0], [k * 0.24, 0.3, 0]), "#7a5cf0"), m(cut(star(0.11), 0.05, 0.02), skin("#ffce3a", 0.3, 0.5), [k * 0.25, 0.37, -0.02], [0, 0, -k * 0.2])]));
/** A rich man's hat, served on a plate. */
const hatOnPlate = () => group([0, 0.4, 0.56], m(lathe([[0, -0.13], [0.2, -0.13], [0.31, -0.085], [0.3, -0.075], [0.19, -0.11], [0, -0.11]]), skin("#ffffff", 0.3, 0.2)), m(rod(0.2, 0.02), skin("#3b3350", 0.5, 0.2), [0, -0.09, 0]), m(rod(0.125, 0.26), skin("#3b3350", 0.5, 0.2), [0, 0.04, 0]), m(rod(0.129, 0.055), skin("#ff3f5e", 0.4, 0.3), [0, -0.045, 0]));
/** A sparkler, fizzing in one paw. */
const sparkler = () => group([-0.08, 0.05, 0.08], m(rod(0.016, 0.5), "#8a7fa0", [0, 0.2, 0]), Object.assign(group([0, 0.5, 0], m(ball(0.05), flat("#fff3b0")), ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return m(soft(0.04, i % 2 ? 0.13 : 0.2, 0.035, 0.016), skin(i % 2 ? "#ff8a1f" : "#ffc21a", 0.3, 0.7), [Math.sin(a) * 0.16, Math.cos(a) * 0.16, 0], [0, 0, -a]); })), { name: "fizz" }));
/** The same hat, worn. */
const topHat = () => group([0.05, 0, 0.06], m(rod(0.27, 0.03), skin("#3b3350", 0.5, 0.2)), m(rod(0.175, 0.32), skin("#3b3350", 0.5, 0.2), [0, 0.17, 0]), m(rod(0.18, 0.07), skin("#ff3f5e", 0.4, 0.3), [0, 0.06, 0]));
/** A king's gold crown, with a jewel on every other point. */
const kingsCrown = () => group([0.04, 0.02, 0.06], m(lathe([[0.19, -0.05], [0.215, -0.05], [0.235, 0.09], [0.21, 0.09]]), GOLD), m(rod(0.19, 0.06), skin("#c2185b", 0.7, 0.25), [0, 0.02, 0]),
  ...Array.from({ length: 8 }, (_, i) => { const t = (i / 8) * Math.PI * 2, x = Math.sin(t), z = Math.cos(t); return group([x * 0.222, 0.08, z * 0.222], m(new ConeGeometry(0.075, 0.17, 20), GOLD, [0, 0.06, 0], [0, 0, 0], [1, 1, 0.5]).rotateY(t), m(ball(0.032), skin(["#ff3f6e", "#37b6ff"][i % 2], 0.2, 0.35), [0, 0.15, 0]), m(ball(0.026), skin(["#37b6ff", "#ff3f6e"][i % 2], 0.2, 0.35), [x * 0.008, -0.055, z * 0.008])); }));
/** The ring of sweet bread for Three Kings' Day, with its candied fruit, tipped up so you can see it. */
const rosca = () => {
  const g = group([0, 0.38, 0.56], m(ring(0.19, 0.085), skin("#dd9a4e", 0.6, 0.2)),
    ...Array.from({ length: 9 }, (_, i) => { const t = (i / 9) * Math.PI * 2; return m(soft(0.05, 0.13, 0.03, 0.014), skin(["#ff3f5e", "#35b56a", "#ffce3a"][i % 3], 0.3, 0.3), [Math.sin(t) * 0.19, Math.cos(t) * 0.19, 0.083], [0, 0, -t]); }),
    ...Array.from({ length: 18 }, (_, i) => { const t = (i / 18) * Math.PI * 2 + 0.17, r = i % 2 ? 0.16 : 0.225; return m(ball(0.012), "#ffffff", [Math.sin(t) * r, Math.cos(t) * r, 0.08]); }));
  g.rotation.x = -0.25;
  return g;
};
const broom = () => group([0, 0.1, 0.05], m(rod(0.02, 0.95), WOOD, [0, 0.05, 0]), m(rod(0.05, 0.05), skin("#ff5f9e", 0.4, 0.3), [0, -0.4, 0]), m(lathe([[0, 0], [0.06, 0], [0.16, -0.24], [0, -0.24]]), skin("#ffce3a", 0.7, 0.25), [0, -0.42, 0], [0, 0, 0], [1.2, 1, 0.6]));
/** The washing-up, done. */
const dishes = () => group([0, 0.34, 0.56], ...[0, 1, 2, 3].map((i) => m(lathe([[0, 0], [0.13, 0], [0.26, 0.045], [0.25, 0.06], [0.12, 0.02], [0, 0.02]]), skin(["#5cc3ff", "#ffffff", "#ff8fb4", "#ffffff"][i], 0.25, 0.25), [i % 2 ? 0.01 : -0.01, i * 0.052, 0])), m(lathe([[0, 0], [0.06, 0], [0.085, 0.05], [0.09, 0.15], [0.075, 0.15], [0.07, 0.06], [0, 0.03]]), skin("#ffce3a", 0.3, 0.3), [0, 0.2, 0]));
const redHeart = () => heartWith((c) => { c.fillStyle = "#ff3f6e"; c.fillRect(0, 0, 256, 256); });
const yacht = () => group([0, 0.42, 0.54], m(cut((s) => { s.moveTo(-0.27, -0.03); s.lineTo(0.33, 0.01); s.quadraticCurveTo(0.24, -0.16, 0.14, -0.16); s.lineTo(-0.21, -0.16); s.quadraticCurveTo(-0.26, -0.11, -0.27, -0.03); }, 0.1, 0.02), skin("#2467c9", 0.35, 0.2), [0, 0, -0.05]), m(soft(0.34, 0.09, 0.1, 0.03), skin("#ffffff", 0.3, 0.25), [-0.05, 0.03, 0]), m(soft(0.2, 0.08, 0.08, 0.025), skin("#ffffff", 0.3, 0.25), [-0.07, 0.11, 0]), ...[-0.15, -0.05, 0.05].map((x) => m(ball(0.02), "#3b3350", [x, 0.03, 0.05])), m(rod(0.01, 0.16), GOLD, [-0.08, 0.2, 0]), m(cut((s) => { s.moveTo(0, 0); s.lineTo(-0.11, 0.035); s.lineTo(0, 0.07); }, 0.008, 0.003), skin("#ff3f5e", 0.4, 0.3), [-0.085, 0.2, 0]));
/** The bill for a home: a very long one. */
const rentBill = () => {
  const map = drawn(256, 420, (c) => {
    c.fillStyle = "#fffaf0"; c.fillRect(0, 0, 256, 420);
    c.fillStyle = "#e5484d"; c.beginPath(); c.moveTo(128, 24); c.lineTo(196, 84); c.lineTo(176, 84); c.lineTo(176, 140); c.lineTo(80, 140); c.lineTo(80, 84); c.lineTo(60, 84); c.fill();
    c.fillStyle = "#fffaf0"; c.fillRect(114, 100, 28, 40);
    c.fillStyle = "#b8aecb"; for (let i = 0; i < 6; i++) { c.fillRect(28, 170 + i * 25, 100 + (i % 3) * 18, 9); c.fillRect(190, 170 + i * 25, 38, 9); }
    c.fillStyle = "#e5484d"; c.font = "900 66px sans-serif"; c.textAlign = "center"; c.fillText("9,999", 128, 386);
  });
  return group([0, 0.42, 0.56], m(soft(0.4, 0.64, 0.02, 0.008), "#fffaf0"), m(new PlaneGeometry(0.38, 0.62), new MeshStandardMaterial({ map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.2, roughness: 0.7 }), [0, 0, 0.013]));
};
/** A card reader with a gold cross on its screen, for a collection plate that takes cards. */
const cardReader = () => {
  const map = drawn(256, 224, (c) => {
    c.fillStyle = "#153f3a"; c.fillRect(0, 0, 256, 224);
    c.fillStyle = "#ffd257"; c.fillRect(70, 34, 24, 156); c.fillRect(34, 78, 96, 24);
    c.strokeStyle = "#8ff5cf"; c.lineWidth = 16; c.lineCap = "round";
    [34, 64, 94].forEach((r) => { c.beginPath(); c.arc(136, 112, r, -0.8, 0.8); c.stroke(); });
  });
  return group([0, 0.42, 0.56], m(soft(0.36, 0.56, 0.09, 0.035), skin("#5b3fe0", 0.35, 0.15)),
    m(new PlaneGeometry(0.28, 0.245), new MeshStandardMaterial({ map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.5, roughness: 0.4 }), [0, 0.12, 0.047]),
    ...Array.from({ length: 9 }, (_, i) => m(soft(0.068, 0.05, 0.03, 0.012), i === 8 ? "#4fd49a" : "#fff4e2", [(i % 3 - 1) * 0.092, -0.07 - Math.floor(i / 3) * 0.068, 0.05])));
};
/** A placard with three Finiboos side by side. */
const placard = () => {
  const map = drawn(384, 256, (c) => {
    c.fillStyle = "#ff3f5e"; c.fillRect(0, 0, 384, 256);
    [82, 192, 302].forEach((x, i) => {
      c.fillStyle = "#ffffff"; c.beginPath(); c.ellipse(x, 104, 47, 42, 0, 0, 7); c.fill(); c.beginPath(); c.roundRect(x - 26, 140, 52, 66, 16); c.fill();
      c.strokeStyle = "#ffffff"; c.lineWidth = 17; c.lineCap = "round"; c.beginPath(); c.moveTo(x - 24, 164); c.lineTo(x - 56, 178); c.moveTo(x + 24, 164); c.lineTo(x + 56, 178); c.stroke();
      c.fillStyle = "#3b3350"; for (const k of [-15, 15]) { c.beginPath(); c.ellipse(x + k, 104, 5, 7, 0, 0, 7); c.fill(); }
      c.strokeStyle = "#3b3350"; c.lineWidth = 4; c.beginPath(); c.arc(x, 112, 7 + i, 0.3, 2.84); c.stroke();
    });
  });
  return group([0, 0, 0.04], m(rod(0.022, 0.8), WOOD, [-0.06, 0.24, 0]), m(soft(0.72, 0.5, 0.04, 0.02), skin("#ff3f5e", 0.5), [-0.2, 0.82, 0]), m(new PlaneGeometry(0.68, 0.46), new MeshStandardMaterial({ map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.2, roughness: 0.6 }), [-0.2, 0.82, 0.023]));
};

const hearts = () => {
  const h = cut((s) => { s.moveTo(0, -0.1); s.bezierCurveTo(-0.18, 0.02, -0.09, 0.145, 0, 0.055); s.bezierCurveTo(0.09, 0.145, 0.18, 0.02, 0, -0.1); }, 0.03, 0.02);
  return group([0, 0.75, 0.3], ...[0, 1, 2, 3].map((i) => m(h, skin(i % 2 ? "#ff8fb4" : "#ff4f86", 0.3, 0.35))));
};
const floating = (g: Object3D, u: number) => g.children.forEach((c, i) => {
  const v = (u + i / 4) % 1, k = i % 2 ? 1 : -1;
  c.position.set(k * (0.5 + 0.1 * (i > 1 ? 1 : 0) + Math.sin(v * 6 + i) * 0.05), v * 0.85, 0);
  c.scale.setScalar(Math.max(0.001, Math.min(1, v * 5, (1 - v) * 4)));
  c.rotation.z = -k * 0.2 + Math.sin(v * 5) * 0.2;
});

// ------------------------------------------------------------------- poses

const P = {
  leaf: { on: "right", make: leaf, tick: (o, u) => { o.rotation.z = wobble(u) * 0.02; } },
  lit: { on: "ground", make: () => group([0.72, 0.36, 0.35], lantern()) },
  zzz: { on: "ground", make: zzz, tick: snoring },
  scarf: { on: "chest", make: (team) => scarf(...(team ?? TEAM)) },
  woolly: { on: "chest", make: () => scarf("#45b6a5", "#fff1d6") },
  snowman: { on: "ground", make: snowman, tick: (o, u) => { o.rotation.z = wobble(u) * 0.025; } },
  mug: { on: "chest", make: () => mug(), left: [0.15, 0.0, 0.0], right: [-0.15, 0.0, 0.0], tick: steaming },
  shades: { on: "head", make: shades },
  lolly: { on: "right", make: lolly },
  sunflower: { on: "right", make: () => group([0, 0, 0], flower("#ffc629", 0.24, 0.62)), tick: nodding },
  hearts: { on: "ground", make: hearts, tick: floating },
  lantern: { on: "right", make: () => group([0, 0, 0], lantern()), tick: nodding },
  lamp: { on: "left", make: () => group([0, 0, 0], lantern()), tick: nodding },
  kite: { on: "left", make: kite, tick: (o, u) => { o.rotation.z = wobble(u) * 0.07; } },
  trophy: { on: "chest", make: trophy, left: [0.27, 0.2, 0], right: [-0.27, 0.2, 0] },
  football: { on: "ground", make: () => group([-0.62, 0.2, 0.35], football()), tick: (o, u) => { o.rotation.z = wobble(u) * 0.12; } },
  bloom: { on: "ground", make: () => { const o = pot(tulip(0.17, 0.58, 0, 1)); o.position.set(-0.86, 0.13, 0.1); return o; } },
  giant: { on: "ground", make: () => group([0.6, 0, -0.1], tulip(0.24, 1.2, 0, 1)), tick: nodding },
  can: { on: "right", make: () => group([0, -0.06, 0.05], can()), tick: nodding },
  sprout: { on: "chest", make: () => pot(group([0, 0, 0], m(tube(0.016, [0, 0, 0], [0.01, 0.08, 0], [0, 0.16, 0]), "#5cb85f"), ...[-1, 1].map((k) => m(ball(1), "#7bd07a", [k * 0.075, 0.18, 0], [0, 0, k * 0.5], [0.085, 0.022, 0.05])))), left: [0.19, 0, 0], right: [-0.19, 0, 0] },
  droop: { on: "chest", make: () => pot(tulip(0.12, 0.34, 0.75, 0.3)), left: [0.19, 0, 0], right: [-0.19, 0, 0] },
  rocky: { on: "chest", make: () => pot(tulip(0.13, 0.36)), left: [0.19, 0, 0], right: [-0.19, 0, 0], tick: (o, u) => { o.rotation.z = wobble(u) * 0.32; } },
  bud: { on: "ground", make: () => { const o = pot(tulip(0.13, 0.46, 0.2, 0.2)); o.position.set(0.8, 0.13, 0.1); return o; } },
  gamepad: { on: "chest", make: gamepad, left: [0.23, -0.02, -0.03], right: [-0.23, -0.02, -0.03], tick: (o, u) => { o.rotation.z = wobble(u) * 0.1; } },
  knight: { on: "chest", make: () => knight(GOLD), left: [0.17, 0.02, 0], right: [-0.17, 0.02, 0] },
  pawn: { on: "chest", make: pawn, left: [0.12, 0, 0], right: [-0.12, 0, 0] },
  charged: { on: "chest", make: () => battery(3, "#53cf74"), left: [0.2, 0, 0], right: [-0.2, 0, 0] },
  halfway: { on: "chest", make: () => battery(2, "#ffb52e"), left: [0.2, 0, 0], right: [-0.2, 0, 0] },
  flat: { on: "chest", make: () => battery(1, "#f2546b"), left: [0.2, 0, 0], right: [-0.2, 0, 0] },
  plugged: { on: "chest", make: () => battery(3, "#53cf74", true), left: [0.2, 0, 0], right: [-0.2, 0, 0] },
  balloons: { on: "right", make: balloons, tick: (o, u) => { o.rotation.z = wobble(u) * 0.05; } },
  suitcase: { on: "chest", make: suitcase, left: [0.25, 0.02, 0], right: [-0.25, 0.02, 0] },
  cake: { on: "chest", make: cake, left: [0.27, -0.08, 0], right: [-0.27, -0.08, 0], tick: burning },
  parcel: { on: "chest", make: parcel, left: [0.2, 0, 0], right: [-0.2, 0, 0] },
  hat: { on: "head", make: partyHat, above: -0.05 },
  posy: { on: "right", make: () => group([0, -0.12, 0.04], flower("#ff8fb4", 0.16, 0.5, -0.62)), tick: (o, u) => { o.rotation.z = 0.12 + wobble(u) * 0.05; } },
  popcorn: { on: "chest", make: popcorn, left: [0.19, -0.02, 0], right: [-0.19, -0.02, 0] },
  candle: { on: "chest", make: candle, left: [0.1, -0.06, 0], right: [-0.1, -0.06, 0], tick: lit },
  cuba: { on: "chest", make: heartForCuba, left: [0.23, -0.03, 0], right: [-0.23, -0.03, 0], tick: (o, u) => { o.scale.setScalar(1 + wobble(u * 2) * 0.03); } },
  sparkler: { on: "right", make: sparkler, tick: (o, u) => { o.rotation.z = 0.2 + wobble(u, 2) * 0.14; const f = o.getObjectByName("fizz")!; f.rotation.z = u * Math.PI * 2; f.scale.setScalar(1 + wobble(u, 4) * 0.12); } },
  tophat: { on: "head", make: topHat, above: -0.04 },
  crown: { on: "head", make: kingsCrown, above: 0 },
  rosca: { on: "chest", make: rosca, left: [0.25, 0, 0], right: [-0.25, 0, 0], tick: (o, u) => { o.rotation.z = wobble(u) * 0.05; } },
  broom: { on: "right", make: broom, tick: (o, u) => { o.rotation.z = wobble(u, 2) * 0.28; } },
  dishes: { on: "chest", make: dishes, left: [0.24, 0.02, 0], right: [-0.24, 0.02, 0], tick: (o, u) => { o.rotation.z = wobble(u, 2) * 0.04; } },
  heart: { on: "chest", make: redHeart, left: [0.23, -0.03, 0], right: [-0.23, -0.03, 0], tick: (o, u) => { o.scale.setScalar(1 + wobble(u * 2) * 0.04); } },
  trans: { on: "chest", make: heartForTrans, left: [0.23, -0.03, 0], right: [-0.23, -0.03, 0], tick: (o, u) => { o.scale.setScalar(1 + wobble(u * 2) * 0.03); } },
  boppers: { on: "head", make: boppers, above: 0, tick: (o, u) => { o.rotation.z = wobble(u, 2) * 0.07; } },
  hatplate: { on: "chest", make: hatOnPlate, left: [0.27, -0.09, 0], right: [-0.27, -0.09, 0] },
  yacht: { on: "chest", make: yacht, left: [0.24, -0.1, 0], right: [-0.24, -0.1, 0], tick: (o, u) => { o.rotation.z = wobble(u) * 0.09; } },
  bill: { on: "chest", make: rentBill, left: [0.21, 0.05, 0], right: [-0.21, 0.05, 0], tick: (o, u) => { o.rotation.z = wobble(u, 2) * 0.05; } },
  reader: { on: "chest", make: cardReader, left: [0.21, -0.04, 0], right: [-0.21, -0.04, 0], tick: (o, u) => { o.rotation.z = wobble(u, 2) * 0.05; } },
  placard: { on: "right", make: placard, tick: (o, u) => { o.rotation.z = 0.08 + wobble(u, 2) * 0.09; } },
  letter: { on: "chest", make: loveLetter, left: [0.25, -0.02, 0], right: [-0.25, -0.02, 0], tick: (o, u) => { o.rotation.z = wobble(u) * 0.06; } },
  envelope: { on: "chest", make: redEnvelope, left: [0.17, -0.02, 0], right: [-0.17, -0.02, 0], tick: (o, u) => { o.rotation.z = wobble(u) * 0.07; } },
  plumes: { on: "head", make: plumes, above: -0.35, tick: swaying },
  strawberry: { on: "chest", make: strawberry, left: [0.14, -0.1, 0], right: [-0.14, -0.1, 0] },
} satisfies Record<string, Prop>;

/** Everything a reading can make a Fini do. Reading.java uses the same names. */
export const POSES = {
  rain: { clip: "fin_custom_leaf", face: "smile", props: ["leaf"] },
  storm: { clip: "fin_custom_huddle", face: "poorly", props: ["lit"] },
  snow: { clip: "fin_dance", face: "thrilled", props: ["woolly", "snowman"] },
  cold: { clip: "fin_neutral_idle", face: "munch", props: ["woolly", "mug"] },
  /** Out in the frost with its paws free. */
  frosty: { clip: "fin_custom_stamp", face: "smile", props: ["woolly"] },
  hot: { clip: "fin_neutral_idle", face: "smug", props: ["shades", "lolly"] },
  sun: { clip: "fin_happy_idle2", face: "happy", props: ["sunflower"] },
  /** Looking at a cloud shaped like toast. The cloud is up in the sky (ToastCloud.tsx): it was a puzzle next to its head. */
  toast: { clip: "fin_neutral_idle", face: "smile", props: [] },
  fog: { clip: "fin_custom_peer", face: "open", props: ["lamp"] },
  wind: { clip: "fin_custom_gale", face: "fierce", props: ["kite"] },
  win: { clip: "fin_happy_idle2", face: "laugh", props: ["trophy"] },
  bigwin: { clip: "fin_dance", face: "wow", props: ["trophy", "scarf"] },
  loss: { clip: "fin_mope", face: "sad", props: ["scarf"] },
  draw: { clip: "fin_neutral_idle", face: "calm", props: ["scarf"] },
  bigloss: { clip: "fin_neutral_littlecold", face: "poorly", props: ["scarf"] },
  /** An ordinary day between games, the day of one, while it is on, and no games for weeks. */
  match: { clip: "fin_happy_idle2", face: "smile", props: ["scarf", "football"] },
  matchday: { clip: "fin_happy_idle2", face: "thrilled", props: ["scarf", "football"] },
  playing: { clip: "fin_neutral_idle", face: "open", props: ["scarf"] },
  rest: { clip: "fin_neutral_yawn", face: "sleepy", props: ["football"] },
  /** At the ground, with its paws free and its mood its own. */
  fan: { clip: "fin_happy_idle2", face: "smile", props: ["scarf"] },
  up: { clip: "fin_happy_idle2", face: "happy", props: ["bloom", "can"] },
  bigup: { clip: "fin_dance", face: "thrilled", props: ["giant", "can", "hat"] },
  level: { clip: "fin_neutral_idle", face: "smile", props: ["sprout"] },
  down: { clip: "fin_neutral_idle", face: "sad", props: ["droop"] },
  /** Hanging on to its flower in a gale, up again after a bad run, unsteady, and a shut market. */
  bigdown: { clip: "fin_neutral_littlecold", face: "poorly", props: ["droop"] },
  /** A really big loss: the only thing that makes it cry. */
  tears: { clip: "fin_neutral_littlecold", face: "crying", props: ["droop"] },
  rebound: { clip: "fin_dance", face: "love", props: ["bloom", "can"] },
  swing: { clip: "fin_neutral_idle", face: "open", props: ["rocky"] },
  shut: { clip: "fin_neutral_yawn", face: "smug", props: ["bud", "lantern"] },
  game: { clip: "fin_neutral_idle", face: "fierce", props: ["gamepad"] },
  checkmate: { clip: "fin_happy_idle2", face: "smug", props: ["knight"] },
  chess: { clip: "fin_neutral_idle", face: "smile", props: ["pawn"] },
  charged: { clip: "fin_happy_idle2", face: "happy", props: ["charged"] },
  halfway: { clip: "fin_neutral_idle", face: "smile", props: ["halfway"] },
  flat: { clip: "fin_neutral_yawn", face: "poorly", props: ["flat"] },
  plugged: { clip: "fin_happy_idle2", face: "love", props: ["plugged"] },
  balloon: { clip: "fin_happy_idle2", face: "happy", props: ["balloons"] },
  packed: { clip: "fin_happy_idle2", face: "thrilled", props: ["suitcase", "hat"] },
  cake: { clip: "fin_happy_idle2", face: "wow", props: ["cake", "hat"] },
  morning: { clip: "fin_neutral_yawn", face: "smile", props: ["mug"] },
  evening: { clip: "fin_neutral_idle", face: "smug", props: ["lantern"] },
  asleep: { clip: "fin_custom_slumber", face: "asleep", props: ["zzz"] },
  /** Just woken, not on its feet yet. */
  waking: { clip: "fin_neutral_idle", face: "calm", props: [] },
  /** On its way down to sleep. */
  nodding: { clip: "fin_custom_slumber", face: "sleepy", props: [] },
  parcel: { clip: "fin_happy_idle2", face: "thrilled", props: ["parcel"] },
  sulk: { clip: "fin_neutral_idle", face: "cross", props: [] },
  love: { clip: "fin_dance", face: "love", props: ["hearts"] },
  eat: { clip: "fin_neutral_idle", face: "munch", props: ["strawberry"] },
} satisfies Record<string, { clip: string; face: FaceName; props: (keyof typeof P)[] }>;
export type Pose = keyof typeof POSES;
export type PropName = keyof typeof P;
export const isPose = (s: string): s is Pose => s in POSES;

// ----------------------------------------------------------------- wearing

const BONE: Record<Exclude<On, "ground">, string> = { chest: "Fin_Bone_Spine002", head: "Fin_Bone_Head", right: "Fin_Bone_Hand_R", left: "Fin_Bone_Hand_L" };
const _inv = new Matrix4(), _q = new Quaternion(), _p = new Quaternion(), a = new Vector3(), b = new Vector3(), c = new Vector3(), aim = new Vector3();

export type Dressed = { things: Group; tick: (u: number, t: number) => void; off: () => void };
/** Gives a Fini its things: those of a pose, or any you name. Call `tick` after its move has been played for the frame. */
export function dress(root: Object3D, pose: Pose | PropName[], team?: readonly string[]): Dressed {
  const things = new Group(), bones = new Map<string, { bone: Object3D; rest: Matrix4 }>();
  things.name = "things";
  root.traverse((o) => {
    const s = (o as SkinnedMesh).skeleton;
    if (s) s.bones.forEach((bone, i) => bones.set(bone.name, { bone, rest: s.boneInverses[i] }));
  });
  const held = (typeof pose === "string" ? (POSES[pose].props as PropName[]) : pose).map((k) => {
    const p: Prop = P[k], hold = new Group(), made = p.make(team), at = p.on === "ground" ? undefined : bones.get(BONE[p.on]);
    hold.matrixAutoUpdate = false;
    hold.add(made);
    things.add(hold);
    if (p.above !== undefined) made.position.y = crown(root, made.position) + p.above;
    return { p, hold, made, at, home: made.position.clone() };
  });
  root.add(things);
  return {
    things,
    tick(u, t) {
      root.updateWorldMatrix(true, true);
      _inv.copy(root.matrixWorld).invert();
      for (const { p, hold, made, at } of held) {
        p.tick?.(made, u, t);
        if (at) {
          hold.matrix.multiplyMatrices(_inv, at.bone.matrixWorld);
          if (p.on === "chest" || p.on === "head") hold.matrix.multiply(at.rest);
          else { // in a paw: it goes where the paw goes, but stays upright
            a.setFromMatrixPosition(hold.matrix);
            hold.matrix.makeTranslation(a.x + (p.on === "right" ? -0.03 : 0.03), a.y - 0.03, a.z + 0.07);
          }
        }
        hold.matrixWorldNeedsUpdate = true;
        hold.updateMatrixWorld(true);
        for (const side of ["L", "R"] as const) {
          const spot = side === "L" ? p.left : p.right;
          if (spot) reach(bones, side, made.localToWorld(aim.set(...spot)));
        }
      }
    },
    off() {
      root.remove(things);
      things.traverse((o) => { (o as Mesh).geometry?.dispose(); });
    },
  };
}

/** The highest thing on its head around here, standing at rest. */
function crown(root: Object3D, at: Vector3) {
  let y = 1.3;
  root.traverse((o) => {
    const mesh = o as SkinnedMesh, p = mesh.isSkinnedMesh ? mesh.geometry.attributes.position : null;
    if (p) for (let i = 0; i < p.count; i += 2) if (p.getY(i) > y && Math.abs(p.getX(i) - at.x) < 0.09 && Math.abs(p.getZ(i) - at.z) < 0.12) y = p.getY(i);
  });
  return y;
}

/** Bends an arm so the paw gets as near as it can. Fini arms are short. */
function reach(bones: Map<string, { bone: Object3D }>, side: "L" | "R", to: Vector3) {
  const paw = bones.get(`Fin_Bone_Hand_${side}`)?.bone, arm = ["ForeArm", "UpperArm"].map((n) => bones.get(`Fin_Bone_${n}_${side}`)?.bone);
  if (!paw) return;
  for (let i = 0; i < 6; i++) for (const bone of arm) {
    if (!bone?.parent) continue;
    bone.getWorldPosition(a);
    paw.getWorldPosition(b);
    _q.setFromUnitVectors(b.sub(a).normalize(), c.copy(to).sub(a).normalize());
    bone.parent.getWorldQuaternion(_p);
    // Turn it in the world, written in its parent's terms.
    bone.quaternion.premultiply(_p.clone().invert().multiply(_q).multiply(_p));
    bone.updateWorldMatrix(false, true);
  }
}

