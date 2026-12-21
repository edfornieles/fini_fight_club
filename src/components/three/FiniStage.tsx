import { Suspense, useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { type Object3D } from "three";
import { FiniModel } from "./FiniModel";
import { FiniProp, FiniClipScene, clipHasScene, type FiniPropKind } from "./FiniProps";
import { FiniRain } from "./FiniRain";
import { FiniFireworks } from "./FiniFireworks";
import { FiniSunbeams } from "./FiniSunbeams";
import { FiniCold } from "./FiniCold";
import { FiniStorm } from "./FiniStorm";
import { FiniVomit } from "./FiniVomit";
import { pickMoodClip, WORKOUT_MOOD_CLIP } from "../../lib/finiAssets";

type FiniStageProps = {
  tokenId: number | string;
  clip?: string;
  /** Drag-to-rotate controls; turn off for small thumbnails. */
  interactive?: boolean;
  /** Animation playback speed — mood expression. */
  timeScale?: number;
  /** Live price mood — drives the face texture (mouth swap). */
  mood?: import("../../lib/finiMood").FiniLiveMood;
  /** Small thumbnails: keep the mood face but upright body (no prone clips). */
  compact?: boolean;
  /** Performance view: mood reads as a workout. */
  workout?: boolean;
  /** Optional emote/seasonal accessory beside the Fini (football, tree, …). */
  prop?: FiniPropKind | null;
  /** Rain VFX (falling drops + floor ripples + droplets on the body). */
  rain?: boolean;
  /** Rain palette — "light" uses deep blues that read on pale Fini backgrounds. */
  rainSurface?: "light" | "dark";
  /** Happy fireworks behind the Fini (for dance / happy emotes). */
  fireworks?: boolean;
  /** Super-sunny environment — warm god-ray shafts + floating dust motes. */
  sunny?: boolean;
};

// Finis share one rig: origin at the feet, ~1.6–2 units tall. Fixed framing
// (same approach as FightClubArena3D) beats auto-fit here — skinned-mesh
// bounds report the bind pose, which made Bounds zoom onto heads.
const LOOK_AT: [number, number, number] = [0, 0.85, 0];

export default function FiniStage({ tokenId, clip, interactive = true, timeScale = 1, mood, compact = false, workout = false, prop, rain = false, rainSurface = "dark", fireworks = false, sunny = false }: FiniStageProps) {
  // Resolve the body clip HERE (same logic FiniModel uses, but lifted up) so we
  // can also attach the clip's prop scene (watchingtv / forest / walk) and its
  // clip-driven VFX (cold / storm). FiniModel honours this explicit clip.
  const bodyMood = mood === "angry" ? "sad" : mood;
  const resolvedClip = clip
    ?? (bodyMood ? (workout ? WORKOUT_MOOD_CLIP[bodyMood] : pickMoodClip(tokenId, bodyMood, compact)) : undefined);
  const cold = !!resolvedClip && /littlecold|shiver/i.test(resolvedClip);
  const storm = !!resolvedClip && /throwstorm|cloud/i.test(resolvedClip);
  const vomit = !!resolvedClip && /vomit/i.test(resolvedClip);
  const rigRef = useRef<Object3D | null>(null);
  return (
    <Canvas
      camera={{ fov: 40, position: [0, 1.0, 4.2] }}
      dpr={[1, 1.5]}
      style={{ width: "100%", height: "100%" }}
      onCreated={({ camera }) => camera.lookAt(...LOOK_AT)}
    >
      <ambientLight intensity={0.7} />
      <directionalLight position={[3, 5, 4]} intensity={1.1} />
      <directionalLight position={[-4, 2, -3]} intensity={0.6} />
      <Suspense fallback={null}>
        <FiniModel tokenId={tokenId} clip={resolvedClip} timeScale={timeScale} mood={mood} compact={compact} workout={workout} rigRef={rigRef} />
      </Suspense>
      {/* A clip with its own prop scene shouldn't also get a loose contextual
          prop (e.g. a watching-tv Fini + a stray balloon) — show one or the other. */}
      {!clipHasScene(resolvedClip) && <FiniProp kind={prop} />}
      {/* Auto-attach the clip's full prop scene in discovery, not just the lab. */}
      <FiniClipScene clip={resolvedClip} rigRef={rigRef} />
      {rain && <FiniRain surface={rainSurface} />}
      {fireworks && <FiniFireworks />}
      {sunny && <FiniSunbeams />}
      {cold && <FiniCold />}
      {storm && <FiniStorm />}
      {vomit && <FiniVomit rigRef={rigRef} />}
      {interactive && <OrbitControls makeDefault enablePan={false} enableZoom={false} target={LOOK_AT} />}
    </Canvas>
  );
}
