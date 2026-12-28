/** Loads a Fini once and hands out copies. */
import { type AnimationClip, type Box3, type Group, type Mesh, type Object3D, Vector3 } from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { applyGhibliToon, hideGlazeShell } from "../../../src/lib/finiToon";
import { mendPaint } from "../../../src/lib/mendPaint";
import { measure } from "../../../src/lib/finiFit";
import { type Look, wearLook } from "./faces";
import type { Mood } from "./native";

/** Where everything is kept. The app carries it all inside; fini.boo points these at its own addresses before the first Fini is asked for. */
export const KEPT = { body: (id: number) => `/characters/${id}.glb`, move: (name: string) => `/anim/${name}.glb`, draco: "/draco/" };
let ready: GLTFLoader | null = null;
const loader = () => (ready ??= new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath(KEPT.draco)));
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
    const g = (await loader().loadAsync(KEPT.body(id))).scene;
    mendPaint(g, id);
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
    const { animations } = await loader().loadAsync(KEPT.move(name));
    return animations.find((a) => a.name === name) ?? animations[0];
  });

export { measure };
/** Shrinks the big ones so every Fini fits the same space. */
export function fit(box: Box3, tall = 1.95, across = 2) {
  const s = box.getSize(new Vector3());
  return Math.min(1.12, tall / s.y, across / s.x);
}

export type FaceName = Mood | "love" | "open" | "munch" | "blink" | "wow" | "laugh" | "asleep" | "cross" | "smug" | "fierce" | "smile" | "grin" | "wince" | "welling" | "crying" | "sobbing";
const FACE: Record<FaceName, Look> = {
  thrilled: { eyes: "happy", mouth: "grin", brows: "raised" },
  happy: { eyes: "own", mouth: "smile", brows: "none" },
  grin: { eyes: "own", mouth: "grin", brows: "none" },
  smile: { eyes: "own", mouth: "smile", brows: "none" },
  calm: { eyes: "own", mouth: "flat", brows: "none" },
  sleepy: { eyes: "sleepy", mouth: "o", brows: "none" },
  asleep: { eyes: "asleep", mouth: "snooze", brows: "none" },
  sad: { eyes: "sad", mouth: "frown", brows: "worried" },
  poorly: { eyes: "sleepy", mouth: "wavy", brows: "worried" },
  cross: { eyes: "cross", mouth: "frown", brows: "cross" },
  fierce: { eyes: "cross", mouth: "grin", brows: "cross" },
  smug: { eyes: "closed", mouth: "smug", brows: "raised" },
  love: { eyes: "hearts", mouth: "grin", brows: "none" },
  open: { eyes: "wide", mouth: "open", brows: "raised" },
  munch: { eyes: "happy", mouth: "munch", brows: "none" },
  blink: { eyes: "closed", mouth: "grin", brows: "none" },
  /** Can't look. */
  wince: { eyes: "closed", mouth: "wavy", brows: "worried" },
  /** A big loss. */
  welling: { eyes: "welling", mouth: "wobble", brows: "worried" },
  crying: { eyes: "weeping", mouth: "wobble", brows: "worried" },
  sobbing: { eyes: "weeping", mouth: "sob", brows: "worried" },
  laugh: { eyes: "happy", mouth: "open", brows: "raised" },
  wow: { eyes: "stars", mouth: "open", brows: "raised" },
};
export const FACES = Object.keys(FACE) as FaceName[];
export const wear = (root: Object3D, face: FaceName, blinking = false) => wearLook(root, blinking ? { ...FACE[face], eyes: "closed" } : FACE[face]);
