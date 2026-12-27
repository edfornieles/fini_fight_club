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

const sizes = new Map<string, Box3>();
/** Its size standing in `clip`, feet at zero. Measured once per Fini. Call it before the model joins a scene. */
export function standingBox(tokenId: number | string, root: Object3D, clip: AnimationClip | undefined): Box3 {
  const key = String(tokenId), known = sizes.get(key);
  if (known) return known;
  const mixer = new AnimationMixer(root);
  if (clip) {
    mixer.clipAction(clip).play();
    mixer.setTime(0.4);
  }
  const box = measure(root);
  mixer.stopAllAction();
  mixer.uncacheRoot(root);
  sizes.set(key, box);
  return box;
}

const corner = new Vector3();
/** The largest size up to 1, scaled from the feet, at which the whole Fini is on screen with a little air around it. */
export function fitScale(box: Box3, holder: Object3D, camera: PerspectiveCamera, edge = 0.93): number {
  holder.parent?.updateWorldMatrix(true, false);
  camera.updateMatrixWorld();
  for (let s = 1; s > 0.45; s -= 0.03) {
    let fits = true;
    for (let i = 0; i < 8 && fits; i++) {
      corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : Math.max(0, box.min.y), i & 4 ? box.max.z : box.min.z).multiplyScalar(s);
      if (holder.parent) corner.applyMatrix4(holder.parent.matrixWorld);
      corner.project(camera);
      // Only the top and sides: scaling from the feet can't change where the feet are.
      fits = Math.abs(corner.x) <= edge && corner.y <= edge;
    }
    if (fits) return s;
  }
  return 0.45;
}
