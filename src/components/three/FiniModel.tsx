import { useEffect, useMemo, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import { Group, type AnimationClip, type Object3D, type PerspectiveCamera } from "three";
import { fitScale, standingOutline } from "../../lib/finiFit";
import { clipUrl, loadClips } from "../../lib/clipCache";
import { SkeletonUtils } from "three-stdlib";
import { useGLTF, useAnimations } from "@react-three/drei";
import { FINI_ANIMATIONS_URL, FINI_IDLE_CLIP, WORKOUT_MOOD_CLIP, pickMoodClip, finiModelUrl } from "../../lib/finiAssets";
import { applyMoodFace, applyExpression, readExpression, type FaceExpression } from "../../lib/finiFaceMood";
import { useFrame } from "@react-three/fiber";
import { applyGhibliToon, hideGlazeShell } from "../../lib/finiToon";
import { mendPaint } from "../../lib/mendPaint";
import { mendTies } from "../../lib/mendTies";
import type { FiniLiveMood } from "../../lib/finiMood";

useGLTF.preload(FINI_ANIMATIONS_URL);

type FiniModelProps = {
  tokenId: number | string;
  clip?: string;
  scale?: number;
  /** Animation playback speed — mood expression (sad Finis idle slowly). */
  timeScale?: number;
  /** Live price mood — swaps the face texture's mouth (frown/flat/squiggle). */
  mood?: FiniLiveMood;
  /** Holds this face, whatever the move or the mood would show. */
  face?: FaceExpression;
  /** Small thumbnails: keep the mood FACE but use an upright body clip — the
   *  dramatic prone clips (near-dead collapse) read as a crumpled speck in a
   *  120px card. The big viewer / arena leave this off for the full drama. */
  compact?: boolean;
  /** Performance-over-time view (Explore): the mood reads as a workout —
   *  training hard + happy when winning, struggling when down, floored when
   *  crashing — instead of the random dance/idle pick. */
  workout?: boolean;
  /** Receives the cloned rig root once it mounts, so bone-attached props / VFX
   *  (held items, the vomit gush) can look up and follow any bone by name. */
  rigRef?: MutableRefObject<Object3D | null>;
  /** One Fini in a window: draw the ones with big hats or wings smaller, so nothing is cut off. "measure": only work out how big it is, for `knownOutline`. */
  fit?: boolean | "measure";
};

export function FiniModel({ tokenId, clip, scale = 1, timeScale = 1, mood, face, compact = false, workout = false, rigRef, fit = false }: FiniModelProps) {
  const groupRef = useRef<Group>(null);
  const char = useGLTF(finiModelUrl(tokenId), true);
  const anims = useGLTF(FINI_ANIMATIONS_URL);
  // The whole mood-clip library, loaded once and cached globally by drei, so
  // any token can play any of its tier's animations.
  // Only the move this Fini is about to play is fetched (in the background, so the
  // Fini appears at once with its built-in idle and then starts the move).
  const bodyMoodForClip = mood === "angry" ? "sad" : mood;
  const wantedClip = clip ?? (bodyMoodForClip ? (workout ? WORKOUT_MOOD_CLIP[bodyMoodForClip] : pickMoodClip(tokenId, bodyMoodForClip, compact)) : undefined);
  const [extraClips, setExtraClips] = useState<AnimationClip[]>([]);
  useEffect(() => {
    const url = clipUrl(wantedClip);
    if (!url) return;
    let live = true;
    void loadClips(url).then((got) => {
      if (!live || !got.length) return;
      setExtraClips((have) => (got.every((c) => have.some((h) => h.name === c.name)) ? have : [...have, ...got.filter((c) => !have.some((h) => h.name === c.name))]));
    });
    return () => {
      live = false;
    };
  }, [wantedClip]);

  // Clone so the same token can render in several canvases at once (e.g. a
  // clan-card thumb and the big viewer) — a THREE object has one parent, so
  // sharing char.scene directly makes the last mount steal it from the first.
  const sceneClone = useMemo(() => {
    const cloned = SkeletonUtils.clone(char.scene);
    mendTies(cloned);
    mendPaint(cloned, tokenId);
    applyGhibliToon(cloned);
    hideGlazeShell(cloned);
    return cloned;
  }, [char.scene, tokenId]);

  // Big hats and wings: shrink to fit the window, once and again whenever its shape changes.
  const fitRef = useRef<Group>(null);
  const outline = useMemo(
    () => (fit ? standingOutline(tokenId, sceneClone, [...char.animations, ...anims.animations].find((c) => c.name === FINI_IDLE_CLIP)) : null),
    [fit, tokenId, sceneClone, char.animations, anims.animations],
  );
  const fitted = useRef("");
  useFrame(({ camera, size }) => {
    const shape = `${sceneClone.uuid} ${(size.width / size.height).toFixed(2)}`;
    if (!outline || fit === "measure" || !fitRef.current || shape === fitted.current) return;
    fitRef.current.scale.setScalar(fitScale(outline, fitRef.current, camera as PerspectiveCamera));
    fitted.current = shape;
  });

  const shownExpr = useRef("0.0.0");
  // Mood face: redraw the mouth on this clone's face texture (and restore the
  // original when the mood returns to happy). applyMoodFace clones the face
  // material first, so the shared GLTF cache is never mutated.
  useEffect(() => {
    sceneClone.userData.finiMood = mood ?? "happy";
    applyMoodFace(sceneClone, mood ?? "happy");
    shownExpr.current = "0.0.0";
  }, [sceneClone, mood]);

  // Rig-made clips carry facial expressions in the face control bones; follow them.
  useFrame(() => {
    const ex = face ?? readExpression(sceneClone);
    const key = `${ex.eyes}.${ex.mouth}.${ex.brows}`;
    if (key === shownExpr.current) return;
    if (key === "0.0.0") {
      applyMoodFace(sceneClone, mood ?? "happy");
      shownExpr.current = key;
    } else if (applyExpression(sceneClone, ex)) shownExpr.current = key;
  });

  // Expose the cloned rig root so bone-attached props / VFX can follow any bone.
  useEffect(() => {
    if (rigRef) rigRef.current = sceneClone;
  }, [sceneClone, rigRef]);

  const mergedClips = useMemo(
    () => [
      ...char.animations,
      ...anims.animations,
      ...extraClips,
    ],
    [char.animations, anims.animations, extraClips],
  );

  const { actions, names } = useAnimations(mergedClips, groupRef);

  useEffect(() => {
    if (!actions || names.length === 0) return;
    // Priority: explicit battle clip → mood body clip → happy idle. Mood body
    // clip is the workout interpretation (performance view) or a random pick
    // from the tier (deterministic per token, so the collection varies).
    // Angry has no dedicated body anim — reuse sad's body; the face still shows
    // the real angry mood (applyMoodFace above gets the unmodified `mood`).
    const bodyMood = mood === "angry" ? "sad" : mood;
    const moodClip = bodyMood
      ? (workout ? WORKOUT_MOOD_CLIP[bodyMood] : pickMoodClip(tokenId, bodyMood, compact))
      : undefined;
    const target = (clip && actions[clip] ? clip : null)
      ?? (moodClip && actions[moodClip] ? moodClip : null)
      ?? (actions[FINI_IDLE_CLIP] ? FINI_IDLE_CLIP : names[0]);
    const action = actions[target];
    if (!action) return;
    action.reset().fadeIn(0.25).play();
    action.timeScale = timeScale;
    return () => {
      action.fadeOut(0.25);
    };
  }, [actions, names, clip, timeScale, mood, compact, workout, tokenId]);

  return (
    <group ref={groupRef} scale={scale}>
      <group ref={fitRef}>
        <primitive object={sceneClone} />
      </group>
    </group>
  );
}
