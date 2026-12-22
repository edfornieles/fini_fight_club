/** Loads one animation file on demand, without React Suspense: the Fini shows
 *  straight away with its built-in idle and switches moves once the file lands. */
import { GLTFLoader } from "three-stdlib";
import type { AnimationClip } from "three";
import { asset } from "./assetUrl";
import { ALL_MOOD_CLIP_URLS } from "./finiAssets";

const loader = new GLTFLoader();
const cache = new Map<string, Promise<AnimationClip[]>>();
const local = new Set(ALL_MOOD_CLIP_URLS);

/** The file that holds this clip, if it lives in its own file under /anim. */
export function clipUrl(clip: string | undefined): string | null {
  if (!clip) return null;
  const url = asset(`/anim/${clip}.glb`);
  return local.has(url) ? url : null;
}

export function loadClips(url: string): Promise<AnimationClip[]> {
  let p = cache.get(url);
  if (!p) {
    p = loader.loadAsync(url).then((g) => g.animations).catch(() => {
      cache.delete(url);
      return [];
    });
    cache.set(url, p);
  }
  return p;
}
