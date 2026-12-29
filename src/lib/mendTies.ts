import type { BufferGeometry, Object3D, SkinnedMesh } from "three";

/**
 * A few of the originals were saved with some points tied to no bone at all ("not a number"), and
 * whatever hangs on those isn't drawn, which leaves small holes. This ties each one to the same bones
 * as the nearest point that is fine. It mends the loaded shape itself, once, so every copy is whole.
 */
const looked = new WeakSet<BufferGeometry>();

export function mendTies(root: Object3D): void {
  root.traverse((o) => {
    const g = (o as SkinnedMesh).geometry;
    if (!(o as SkinnedMesh).isSkinnedMesh || looked.has(g)) return;
    looked.add(g);
    const at = g.getAttribute("position"), ties = g.getAttribute("skinWeight"), bones = g.getAttribute("skinIndex");
    if (!at || !ties || !bones) return;
    const lost: number[] = [];
    for (let i = 0; i < ties.count; i++) if (!Number.isFinite(ties.getX(i) + ties.getY(i) + ties.getZ(i) + ties.getW(i))) lost.push(i);
    if (!lost.length || lost.length === ties.count) return;
    const gone = new Set(lost);
    for (const i of lost) {
      const x = at.getX(i), y = at.getY(i), z = at.getZ(i);
      let near = -1, least = Infinity;
      for (let k = 0; k < at.count; k++) {
        const far = (at.getX(k) - x) ** 2 + (at.getY(k) - y) ** 2 + (at.getZ(k) - z) ** 2;
        if (far < least && !gone.has(k)) { least = far; near = k; }
      }
      if (near < 0) continue;
      ties.setXYZW(i, ties.getX(near), ties.getY(near), ties.getZ(near), ties.getW(near));
      bones.setXYZW(i, bones.getX(near), bones.getY(near), bones.getZ(near), bones.getW(near));
    }
    ties.needsUpdate = bones.needsUpdate = true;
  });
}
