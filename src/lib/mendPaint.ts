/**
 * New paint for Finis whose own is broken.
 *
 * The Choccies and most Flowsies were saved with a scrambled picture for their skin, so they come
 * out covered in black patches. The shape is fine. This leaves the picture out and colours the shape
 * itself: head and body by the bones that move them, the bits on top one by one. The colours are
 * taken by eye from each one's original artwork.
 */
import { BufferAttribute, type BufferGeometry, Color, type Mesh, type MeshStandardMaterial, type Object3D, type SkinnedMesh } from "three";

type Paint = {
  /** One colour, or one for each side of the face: the viewer's left, then right. */
  head: string | readonly [string, string];
  body: string | readonly [string, string];
  tail?: string;
  ears?: string;
  /** Things worn, by how many points they are made of. */
  worn?: Readonly<Record<number, string>>;
  /** Sprinkles or petals: everything else, in turn. */
  bits: readonly string[];
};
const CHIPS = { 44: "#6b4534", 36: "#6b4534", 26: "#6b4534" };
const CANDY = ["#ee6fc0", "#c79be0", "#f7a8cf", "#efe0d4", "#b946c2", "#f0a05a"];
const PAINT: Record<number, Paint> = {
  1020: { head: "#b5504e", body: "#673c39", tail: "#543230", worn: { ...CHIPS, 507: "#e0a058", 164: "#c93fda" }, bits: CANDY },
  7623: { head: "#634541", body: "#634541", worn: { 352: "#a4333a", 127: "#cdb67c", 89: "#ab5d3e" }, bits: CANDY },
  1830: { head: "#b5504e", body: "#5d3837", worn: { 495: "#c48850", 289: "#7f5546" }, bits: ["#fffaf4", "#f3e6dc", "#ffffff"] },
  5487: { head: "#5a3c3d", body: "#b3a794", tail: "#93887a", worn: { 317: "#a4333a", 132: "#cdb67c", 69: "#ab5d3e" }, bits: CANDY },
  679: { head: "#8a6a55", body: "#8a6a55", tail: "#654a3e", worn: { 499: "#e8ab5c", 164: "#2a86ea", 54: "#f0e0d0" }, bits: ["#6b4534"] },
  9542: { head: ["#f0a4e6", "#ffd44e"], body: ["#ffb088", "#a9ea74"], bits: ["#f2b632", "#d98a2b", "#ffd566"] },
  1023: { head: "#aeacfa", body: "#aeacfa", ears: "#28d3a4", tail: "#28d3a4", bits: ["#a99ad8", "#e2d096", "#8f84c4"] },
  3185: { head: "#eda8ec", body: "#aee49e", tail: "#b06be0", bits: ["#b9a6e6", "#d4c6f4", "#f1dc8e"] },
};
export const isMended = (tokenId: number) => tokenId in PAINT;

/** How high the head starts, for the curls that hang on no bone of the body. */
const NECK = 0.68;
const done = new WeakMap<BufferGeometry, BufferGeometry>();

/** Which separate piece each point belongs to. Points in the same place are the same piece. */
function piecesOf(g: BufferGeometry): Int32Array {
  const pos = g.getAttribute("position"), n = pos.count, up = Int32Array.from({ length: n }, (_, i) => i);
  const find = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const at = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const key = `${Math.round(pos.getX(i) * 5000)},${Math.round(pos.getY(i) * 5000)},${Math.round(pos.getZ(i) * 5000)}`, same = at.get(key);
    if (same === undefined) at.set(key, i); else up[find(i)] = find(same);
  }
  const ix = g.index;
  for (let i = 0, end = ix ? ix.count : n; i < end; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => find(ix ? ix.getX(i + k) : i + k));
    up[a] = b; up[find(c)] = find(b);
  }
  return up.map((_, i) => find(i));
}

function paint(mesh: SkinnedMesh, p: Paint, skin: boolean): BufferGeometry {
  const old = mesh.geometry, ready = done.get(old);
  if (ready) return ready;
  const g = old.clone(), pos = g.getAttribute("position"), n = pos.count, out = new Float32Array(n * 3);
  const joints = g.getAttribute("skinIndex"), weights = g.getAttribute("skinWeight"), piece = piecesOf(g);
  const names = mesh.skeleton.bones.map((b) => {
    for (let o: Object3D | null = b; o; o = o.parent) {
      if (/^tailrig/.test(o.name)) return "tail";
      if (/^earsrig/.test(o.name)) return "ears";
      if (o.name === "Fin_Bone_Head") return "head";
      if (/^Fin_Bone_/.test(o.name)) return "body";
    }
    return "loose";
  });
  const size = new Map<number, number>(), turn = new Map<number, number>();
  for (const at of piece) { size.set(at, (size.get(at) ?? 0) + 1); if (!turn.has(at)) turn.set(at, turn.size); }
  const c = new Color(), other = new Color(), sum = new Color();
  const side = (to: Color, of: string | readonly [string, string], x: number) => {
    if (typeof of === "string") return to.set(of);
    const t = Math.min(1, Math.max(0, x / 0.24 + 0.5));
    return to.set(of[0]).lerp(other.set(of[1]), t * t * (3 - 2 * t));
  };
  for (let i = 0; i < n; i++) {
    if (skin) {
      sum.setRGB(0, 0, 0);
      let all = 0;
      for (let k = 0; k < 4; k++) {
        const w = weights.getComponent(i, k);
        if (!w) continue;
        const part = names[joints.getComponent(i, k)];
        side(c, part === "tail" ? p.tail ?? p.body : part === "ears" ? p.ears ?? p.head : part === "head" || (part === "loose" && pos.getY(i) > NECK) ? p.head : p.body, pos.getX(i));
        sum.add(c.multiplyScalar(w)); all += w;
      }
      sum.multiplyScalar(1 / (all || 1));
    } else sum.set(p.worn?.[size.get(piece[i])!] ?? p.bits[turn.get(piece[i])! % p.bits.length]);
    sum.toArray(out, i * 3);
  }
  g.setAttribute("color", new BufferAttribute(out, 3));
  done.set(old, g);
  return g;
}

/** Gives a copy of a model its new paint, if its own is broken. Call it before the toon look. */
export function mendPaint(root: Object3D, tokenId: number | string): void {
  const p = PAINT[Number(tokenId)];
  if (!p) return;
  root.traverse((o) => {
    const mesh = o as Mesh, m = mesh.material as MeshStandardMaterial;
    if (!(o as SkinnedMesh).isSkinnedMesh || Array.isArray(m) || (m.name !== "normal" && m.name !== "transparent_flat")) return;
    mesh.geometry = paint(o as SkinnedMesh, p, m.name === "transparent_flat");
    const plain = m.clone();
    plain.map = null;
    plain.color.set("#ffffff");
    plain.vertexColors = true;
    mesh.material = plain;
  });
}
