/** Loads a Fini once and hands out copies. Everything comes from inside the app. */
import { AnimationClip, Box3, type Group, type Mesh, type Object3D, type SkinnedMesh, Vector3 } from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { applyExpression, type FaceExpression } from "../../../src/lib/finiFaceMood";
import { applyGhibliToon, hideGlazeShell } from "../../../src/lib/finiToon";
import type { Mood } from "./native";

const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath("/draco/"));
const bodies = new Map<number, Promise<Group>>(), moves = new Map<string, Promise<AnimationClip>>();

/** Tries again next time if it fails, instead of remembering the failure. */
function once<K, V>(kept: Map<K, Promise<V>>, key: K, get: () => Promise<V>): Promise<V> {
  let p = kept.get(key);
  if (!p) {
    p = get();
    p.catch(() => kept.delete(key));
    kept.set(key, p);
  }
  return p;
}

export async function finiBody(id: number): Promise<Object3D> {
  const scene = await once(bodies, id, async () => {
    const g = (await loader.loadAsync(`/characters/${id}.glb`)).scene;
    applyGhibliToon(g);
    hideGlazeShell(g);
    return g;
  });
  const copy = clone(scene);
  copy.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.raycast = () => {}; // every scene has a plain box to touch: checking a finger against each hair stalls a phone
    m.frustumCulled = false; // its box is measured standing still, so a jump could blink it out
  });
  return copy;
}

export const move = (name: string) =>
  once(moves, name, async () => {
    const { animations } = await loader.loadAsync(`/anim/${name}.glb`);
    return animations.find((a) => a.name === name) ?? animations[0];
  });

/** How much room a Fini takes up as it is posed now: some have mushroom hats, some have horns. */
export function measure(root: Object3D): Box3 {
  const all = new Box3(), one = new Box3();
  root.updateWorldMatrix(true, true);
  root.traverse((o) => {
    const m = o as SkinnedMesh;
    if (!m.isMesh) return;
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
/** Shrinks the big ones so every Fini fits the same space. */
export function fit(box: Box3, tall = 1.95, across = 2) {
  const s = box.getSize(new Vector3());
  return Math.min(1.12, tall / s.y, across / s.x);
}

// Eyes, mouth and brows, by place in public/face (see src/lib/faceExpressions.ts).
const EYES = { own: 0, happy: 1, closed: 2, sleepy: 3, wide: 4, hearts: 6, stars: 7, sad: 8 }, MOUTH = { own: 0, open: 1, munch: 2, flat: 3, frown: 4, o: 5, grin: 7, wavy: 9 };
export type FaceName = Mood | "love" | "open" | "munch" | "blink" | "wow";
const FACE: Record<FaceName, FaceExpression> = {
  thrilled: { eyes: EYES.happy, mouth: MOUTH.grin, brows: 1 },
  happy: { eyes: 0, mouth: MOUTH.grin, brows: 0 },
  calm: { eyes: 0, mouth: MOUTH.flat, brows: 0 },
  sleepy: { eyes: EYES.sleepy, mouth: MOUTH.o, brows: 0 },
  sad: { eyes: EYES.sad, mouth: MOUTH.frown, brows: 3 },
  poorly: { eyes: EYES.sleepy, mouth: MOUTH.wavy, brows: 3 },
  love: { eyes: EYES.hearts, mouth: MOUTH.grin, brows: 0 },
  open: { eyes: EYES.wide, mouth: MOUTH.open, brows: 1 },
  munch: { eyes: EYES.happy, mouth: MOUTH.munch, brows: 0 },
  blink: { eyes: EYES.closed, mouth: MOUTH.grin, brows: 0 },
  wow: { eyes: EYES.stars, mouth: MOUTH.open, brows: 1 },
};
/** False while the face pictures are still loading: ask again next frame. */
export const wear = (root: Object3D, face: FaceName, blinking = false) =>
  applyExpression(root, blinking ? { ...FACE[face], eyes: EYES.closed } : FACE[face]);
