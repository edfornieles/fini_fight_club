/**
 * Little models that look painted by hand: soft bands of light with a brushed edge, warm rims, a thin line around them.
 * They carry their own light, so a treat looks the same on the website, in a battle and in the app.
 * A whole model is one mesh and one outline, however many parts it has, which keeps phones quick.
 */
import { BackSide, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Euler, Group, LatheGeometry, Matrix4, Mesh, Quaternion, ShaderMaterial, SphereGeometry, TubeGeometry, Vector2, Vector3 } from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type V3 = [number, number, number];
/** One colour, or a colour for each point (in the part's own space, before it is moved into place). */
export type Paint = string | ((p: Vector3, c: Color) => Color);
export type Finish = { /** Wet shine, 0 to 1. */ gloss?: number; /** Light coming through, like honey. */ glow?: number; /** How rough the brush is. */ brush?: number; /** How heavy the line around it is. At 0 it has none, which also makes it cheaper to draw. */ line?: number };

const NOISE = /* glsl */ `
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }`;

const painted = () => new ShaderMaterial({
  toneMapped: false,
  vertexShader: /* glsl */ `
    attribute vec3 color; attribute vec4 finish;
    varying vec3 vAt, vN, vEye, vC, vF;
    void main() {
      vAt = position; vC = color; vF = finish.xyz; vN = normalMatrix * normal;
      vec4 eye = modelViewMatrix * vec4(position, 1.0);
      vEye = -eye.xyz;
      gl_Position = projectionMatrix * eye;
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vAt, vN, vEye, vC, vF;
    ${NOISE}
    void main() {
      vec3 n = normalize(vN), v = normalize(vEye), l = normalize(vec3(-0.5, 0.78, 0.55));
      float gloss = vF.x, glow = vF.y, brush = vF.z;
      // Broad strokes, dragged sideways, and the tooth of the paper.
      float stroke = noise(vAt * vec3(5.0, 13.0, 5.0) + 3.0), tooth = noise(vAt * vec3(34.0, 60.0, 34.0));
      float d = dot(n, l) + (stroke - 0.5) * 0.34 * brush + (tooth - 0.5) * 0.1 * brush;
      float mid = smoothstep(-0.12, 0.16, d), high = smoothstep(0.58, 0.86, d);
      vec3 base = vC * (1.0 + (stroke - 0.5) * 0.3 * brush + (tooth - 0.5) * 0.12 * brush);
      // Shadows go cool and rich instead of grey. Light goes warm.
      vec3 dark = base * mix(vec3(0.43, 0.34, 0.55), vec3(0.8, 0.6, 0.45), glow);
      vec3 lit = base * vec3(1.1, 1.05, 0.94) + vec3(0.1, 0.085, 0.04) * (1.0 - glow * 0.5);
      vec3 c = mix(mix(dark, base, mid), lit, high);
      // Ground light from below, and light through the far side of anything clear.
      c += base * vec3(0.3, 0.2, 0.1) * smoothstep(0.1, 0.9, -n.y) * (1.0 - mid * 0.6);
      c += base * vec3(1.0, 0.72, 0.4) * glow * smoothstep(-0.1, 0.9, dot(n, normalize(vec3(0.45, -0.7, 0.35)))) * 0.75;
      float edge = 1.0 - max(dot(n, v), 0.0);
      c += (base * 0.7 + vec3(0.16, 0.13, 0.08)) * smoothstep(0.58, 0.8, edge + (stroke - 0.5) * 0.12) * smoothstep(0.0, 0.7, n.y * 0.6 + n.x * 0.5 + 0.1) * 0.55;
      // A brushed dab of shine and a smaller one beside it.
      float h = dot(n, normalize(l + v));
      float dab = smoothstep(0.955, 0.968, h + (stroke - 0.5) * 0.012);
      float small = smoothstep(0.988, 0.992, dot(n, normalize(vec3(0.42, 0.12, 0.9))));
      c = mix(c, vec3(1.0, 0.985, 0.93), (dab * 0.88 + small * 0.4) * gloss);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});
const inked = (width: number) => new ShaderMaterial({
  toneMapped: false, side: BackSide,
  uniforms: { width: { value: width } },
  vertexShader: /* glsl */ `
    attribute vec3 color; attribute vec4 finish; uniform float width; varying vec3 vC;
    ${NOISE}
    void main() { vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * width * finish.w * (0.55 + noise(position * 6.0) * 0.9), 1.0); }`,
  fragmentShader: /* glsl */ `
    varying vec3 vC;
    void main() { gl_FragColor = vec4(vC * vec3(0.24, 0.15, 0.17) + vec3(0.035, 0.013, 0.014), 1.0);
      #include <colorspace_fragment>
    }`,
});

const place = (at: V3, turn: V3, size: V3 | number) =>
  new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), typeof size === "number" ? new Vector3(size, size, size) : new Vector3(...size));

export class Painting {
  private parts: BufferGeometry[] = [];
  /** Put a shape in place and paint it. */
  add(geo: BufferGeometry, paint: Paint, finish: Finish = {}, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0], size: V3 | number = 1) {
    const g = new BufferGeometry(), src = geo.index ? geo : null;
    g.setAttribute("position", geo.attributes.position.clone()); g.setAttribute("normal", geo.attributes.normal.clone());
    const n = g.attributes.position.count;
    g.setIndex(src ? src.index!.clone() : [...Array(n).keys()]);
    const colors = new Float32Array(n * 3), finishes = new Float32Array(n * 4), p = new Vector3(), c = new Color();
    for (let i = 0; i < n; i++) {
      if (typeof paint === "string") c.set(paint); else paint(p.fromBufferAttribute(g.attributes.position, i), c);
      c.toArray(colors, i * 3);
      finishes.set([finish.gloss ?? 0, finish.glow ?? 0, finish.brush ?? 1, finish.line ?? 1], i * 4);
    }
    g.setAttribute("color", new BufferAttribute(colors, 3)); g.setAttribute("finish", new BufferAttribute(finishes, 4));
    g.applyMatrix4(place(at, turn, size));
    this.parts.push(g);
    return this;
  }
  /** Put a smaller painting into this one, such as a flower. */
  put(small: Painting, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0], size: V3 | number = 1) {
    this.parts.push(...small.parts.map((p) => p.clone().applyMatrix4(place(at, turn, size))));
    return this;
  }
  /** Everything as one model, centred and no more than `size` tall or wide. */
  done(size = 1.06, line = 0.0085) {
    const all = mergeGeometries(this.parts), lined = this.parts.filter((p) => p.attributes.finish.getW(0) > 0);
    all.computeBoundingBox();
    const box = all.boundingBox!;
    const wide = Math.max(box.max.x - box.min.x, box.max.y - box.min.y), fit = new Matrix4().makeScale(size / wide, size / wide, size / wide).multiply(new Matrix4().makeTranslation(-(box.max.x + box.min.x) / 2, -(box.max.y + box.min.y) / 2, 0));
    const g = new Group(), body = new Mesh(all.applyMatrix4(fit), painted()), ink = new Mesh(mergeGeometries(lined).applyMatrix4(fit), inked(line));
    this.parts.forEach((p) => p.dispose());
    body.castShadow = true;
    g.add(body, ink);
    return g;
  }
}

/** Blends colours along 0 to 1: `ramp(c, u, "#a", "#b", "#c")`. */
const other = new Color();
export function ramp(c: Color, u: number, ...stops: string[]) {
  const at = Math.min(0.9999, Math.max(0, u)) * (stops.length - 1), i = Math.floor(at);
  return c.set(stops[i]).lerp(other.set(stops[i + 1]), at - i);
}

/** Moves every point of a shape, then joins its seams so the light runs over them smoothly. */
export function shaped(geo: BufferGeometry, move?: (p: Vector3) => void) {
  const g = new BufferGeometry(), pos = geo.attributes.position.clone(), p = new Vector3();
  if (move) for (let i = 0; i < pos.count; i++) { move(p.fromBufferAttribute(pos, i)); pos.setXYZ(i, p.x, p.y, p.z); }
  g.setAttribute("position", pos); g.setIndex(geo.index);
  const joined = mergeVertices(g, 1e-4);
  joined.computeVertexNormals();
  return joined;
}
export const ball = new SphereGeometry(1, 24, 16);
export const bead = new SphereGeometry(1, 7, 5);
/** A smooth outline turned on a wheel, given from the bottom up. */
export const turned = (pts: [number, number][], around = 48, up = 36) =>
  new LatheGeometry(new CatmullRomCurve3(pts.map(([x, y]) => new Vector3(x, y, 0))).getPoints(up).map((p) => new Vector2(Math.max(0.0001, p.x), p.y)), around);
/** A tube whose thickness changes along its length, closed at the ends. */
export function rope(path: V3[], thick: (u: number) => number, along = 40, round = 14) {
  const curve = new CatmullRomCurve3(path.map((p) => new Vector3(...p))), g = new TubeGeometry(curve, along, 1, round), pos = g.attributes.position, v = new Vector3();
  for (let i = 0; i <= along; i++) {
    const u = i / along, c = curve.getPointAt(u), r = i === 0 || i === along ? 0.0005 : thick(u);
    for (let j = 0; j <= round; j++) { const k = i * (round + 1) + j; v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c); pos.setXYZ(k, v.x, v.y, v.z); }
  }
  return shaped(g);
}
/** A flat outline, plumped up. `outline` goes once around as its number goes 0 to 1; `bend` then curls the sheet. */
export function pillow(outline: (u: number) => [number, number], thick: number, bend?: (p: Vector3) => void, around = 56, rings = 12) {
  const g = new SphereGeometry(1, around, rings), pos = g.attributes.position, p = new Vector3();
  const mid = [0, 0];
  for (let i = 0; i < 32; i++) { const [x, y] = outline(i / 32); mid[0] += x / 32; mid[1] += y / 32; }
  for (let i = 0; i < pos.count; i++) {
    const row = Math.floor(i / (around + 1)), col = i % (around + 1), r = Math.sin((row / rings) * Math.PI), up = Math.cos((row / rings) * Math.PI), [x, y] = outline((col % around) / around);
    p.set(mid[0] + (x - mid[0]) * r, mid[1] + (y - mid[1]) * r, up * thick);
    bend?.(p);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  // The sphere's faces wind the other way round once its poles face the viewer, so turn them over if the volume is inside out.
  const ix = g.index!, a = new Vector3(), b = new Vector3(), c = new Vector3();
  let volume = 0;
  for (let i = 0; i < ix.count; i += 3) volume += a.fromBufferAttribute(pos, ix.getX(i)).dot(b.fromBufferAttribute(pos, ix.getX(i + 1)).cross(c.fromBufferAttribute(pos, ix.getX(i + 2))));
  if (volume < 0) for (let i = 0; i < ix.count; i += 3) { const k = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, k); }
  g.computeVertexNormals();
  return g;
}
/** A leaf from its stem (0,0) up to its tip (0,long). `lobes` gives it an oak's wavy edge; `curl` tips it back. */
export function leaf(long: number, wide: number, { lobes = 0, curl = 0.35, fold = 0.35, thick = 0.012 } = {}) {
  const up = lobes ? 34 : 14, half = 3, row = half * 4, pos: number[] = [], ix: number[] = [];
  for (let i = 0; i <= up; i++) {
    const t = i / up, w = (Math.sin(Math.PI * Math.min(1, 0.02 + t * 0.98) ** (lobes ? 1.35 : 0.8)) ** 0.75 * (lobes ? 0.76 + 0.24 * Math.cos((t * lobes + 0.35) * Math.PI * 2) : 1) + 0.03) * wide * 0.5;
    for (let j = 0; j < row; j++) {
      // Once round the edge: across the front, then back behind it.
      const front = j <= half * 2, s = front ? 1 - j / half : -1 + (j - half * 2) / half, x = s * w, y = t * long;
      pos.push(x, y + (lobes ? Math.abs(s) * w * 0.35 : 0), (front ? 1 : -1) * thick * (1 - s * s) + Math.abs(x) * fold - curl * t * t * long);
      if (i < up) { const k = i * row + j, n = i * row + ((j + 1) % row); ix.push(k, k + row, n, n, k + row, n + row); }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(ix); g.computeVertexNormals();
  return g;
}
/** Paint for a leaf: a pale line down the middle, side veins, and a tip of another colour. */
export const leafPaint = (long: number, stem: string, tip: string, vein: string) => (p: Vector3, c: Color) => {
  const u = p.y / long;
  ramp(c, u + Math.abs(p.x) / long * 0.8, stem, tip);
  const middle = Math.max(0, 1 - Math.abs(p.x) / (long * 0.035)), side = Math.max(0, Math.cos((u - Math.abs(p.x) / long * 0.9) * 34) - 0.72) * 1.6;
  return c.lerp(other.set(vein), Math.min(0.75, middle * 0.8 + side * 0.5));
};
/** Something thick running down the outside of a round shape: honey, glaze or foam. `reach` says how far down it gets at each angle. */
export function runny(radius: (y: number) => number, top: number, reach: (a: number) => number, thick: number, around = 120, down = 22) {
  const g = new BufferGeometry(), pos: number[] = [], ix: number[] = [];
  for (let i = 0; i <= around; i++) {
    const a = (i / around) * Math.PI * 2, far = reach(a);
    for (let j = 0; j <= down; j++) {
      const t = 0.5 - 0.5 * Math.cos((j / down) * Math.PI), y = top - far * t, near = (d: number) => Math.sqrt(1 - (1 - Math.min(1, d / (thick * 1.2))) ** 2);
      const r = radius(y) + thick * (j === down ? -0.4 : near(far * t) * near(far * (1 - t)) * (1 + 0.35 * Math.max(0, t - 0.55)));
      pos.push(Math.sin(a) * r, y, Math.cos(a) * r);
      if (i < around && j < down) { const k = i * (down + 1) + j; ix.push(k, k + 1, k + down + 2, k, k + down + 2, k + down + 1); }
    }
  }
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(ix);
  return shaped(g);
}
/** Reads how wide a turned shape is at a height, between the points it was drawn from. */
export function widthAt(pts: [number, number][]) {
  const line = new CatmullRomCurve3(pts.map(([x, y]) => new Vector3(x, y, 0))).getPoints(200);
  return (y: number) => { let best = line[0]; for (const p of line) if (Math.abs(p.y - y) < Math.abs(best.y - y)) best = p; return best.x; };
}
