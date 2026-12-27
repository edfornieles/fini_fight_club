/**
 * Some Finis have huge mushroom hats, antlers or wings. In a small window with a fixed camera those
 * get cut off, so the big ones are drawn smaller. Everyone who already fits stays the size they were.
 */
import { type AnimationClip, AnimationMixer, Box3, type Mesh, type Object3D, type PerspectiveCamera, type SkinnedMesh, Vector3 } from "three";

/** How much room a Fini takes up as it is posed now. The bones decide, so the box stored in the file is no use. */
export function measure(root: Object3D): Box3 {
  const all = new Box3(), one = new Box3();
  root.updateWorldMatrix(true, true);
  root.traverse((o) => {
    const m = o as SkinnedMesh;
    if (!(m as Mesh).isMesh) return;
    if (m.isSkinnedMesh) {
      m.computeBoundingBox();
      one.copy(m.boundingBox!);
    } else {
      m.geometry.computeBoundingBox();
      one.copy(m.geometry.boundingBox!);
    }
    all.union(one.applyMatrix4(m.matrixWorld));
  });
  return all;
}

const outlines = new Map<string, Vector3[]>();
/**
 * Points all over the Fini standing in `clip`, feet at zero. A box would do for a tall hat but not a
 * round one: its corners stick out where there is no hat. Worked out once per Fini.
 */
export function standingOutline(tokenId: number | string, root: Object3D, clip: AnimationClip | undefined): Vector3[] {
  const key = String(tokenId), known = outlines.get(key);
  if (known) return known;
  const mixer = new AnimationMixer(root);
  if (clip) {
    mixer.clipAction(clip).play();
    mixer.setTime(0.4);
  }
  root.updateWorldMatrix(true, true);
  const points: Vector3[] = [];
  root.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh || !m.visible) return;
    const count = m.geometry.attributes.position.count, step = Math.max(1, Math.floor(count / 1500));
    for (let i = 0; i < count; i += step) points.push(m.getVertexPosition(i, new Vector3()).applyMatrix4(m.matrixWorld));
  });
  mixer.stopAllAction();
  mixer.uncacheRoot(root);
  outlines.set(key, points);
  return points;
}

/** The same points, once somebody has asked for them. */
export const knownOutline = (tokenId: number | string) => outlines.get(String(tokenId));

const at = new Vector3();
/** The largest size up to 1, scaled from the feet, at which the whole Fini is on screen with a little air around it. */
export function fitScale(points: Vector3[], holder: Object3D, camera: PerspectiveCamera, edge = 0.84): number {
  holder.parent?.updateWorldMatrix(true, false);
  camera.updateMatrixWorld();
  // Only the top and sides: scaling from the feet can't change where the feet are.
  const fits = (s: number) => points.every((p) => {
    at.copy(p).multiplyScalar(s);
    if (holder.parent) at.applyMatrix4(holder.parent.matrixWorld);
    at.project(camera);
    return Math.abs(at.x) <= edge && at.y <= edge;
  });
  let s = 1;
  while (s > 0.45 && !fits(s)) s -= 0.02;
  return s;
}
