import { Suspense, useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { type Object3D } from "three";
import { FiniModel } from "./FiniModel";
import { FiniLighting } from "./FiniLighting";
import { FiniProp, FiniClipScene, clipHasScene, type FiniPropKind } from "./FiniProps";
import { FiniRain } from "./FiniRain";
import { FiniFireworks } from "./FiniFireworks";
import { FiniSunbeams } from "./FiniSunbeams";
import { FiniCold } from "./FiniCold";
import { FiniStorm } from "./FiniStorm";
import { FiniVomit } from "./FiniVomit";
import { FiniMoodAura } from "./FiniMoodAura";
import { FiniToys, type FiniToyAction } from "./FiniToys";
import { FiniPlayItems, type PlayHandlers } from "./FiniPlayItems";
import { isCold, isRaining, isStormy, type WeatherKind } from "../../lib/weather";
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
  /** The real weather this Fini is linked to. */
  weather?: WeatherKind | null;
  /** Gentle mood aura for showcase views (profile / widget): happy Finis glow
   *  in warm sunbeams, sad/sick ones get a dim blue halo. Off for thumbnails
   *  and battle, where it'd be noise. */
  aura?: boolean;
  /** Real-time 3D ball throw or snack toss in the Fini's own room. */
  toy?: FiniToyAction | null;
  /** Keep each frame readable, so the page can turn it into a picture. */
  capture?: boolean;
  /** Physical food + ball the user can drag (Fini page). */
  play?: PlayHandlers;
};

// Finis share one rig: origin at the feet, ~1.6–2 units tall. Fixed framing
// (same approach as FightClubArena3D) beats auto-fit here — skinned-mesh
// bounds report the bind pose, which made Bounds zoom onto heads.
const LOOK_AT: [number, number, number] = [0, 0.85, 0];

export default function FiniStage({ tokenId, clip, interactive = true, timeScale = 1, mood, compact = false, workout = false, prop, rain = false, rainSurface = "dark", fireworks = false, sunny = false, aura = false, toy = null, play, capture = false, weather = null }: FiniStageProps) {
  // Resolve the body clip HERE (same logic FiniModel uses, but lifted up) so we
  // can also attach the clip's prop scene (watchingtv / forest / walk) and its
  // clip-driven VFX. FiniModel honours this explicit clip.
  const bodyMood = mood === "angry" ? "sad" : mood;
  const resolvedClip = clip
    ?? (bodyMood ? (workout ? WORKOUT_MOOD_CLIP[bodyMood] : pickMoodClip(tokenId, bodyMood, compact)) : undefined);
  // Weather comes from the sky, never from a sad move: a Fini having a bad day isn't in a storm.
  const cold = isCold(weather) || weather === "ice";
  const storm = isStormy(weather);
  const vomit = !!resolvedClip && /vomit/i.test(resolvedClip);
  const hasScene = clipHasScene(resolvedClip);
  const rigRef = useRef<Object3D | null>(null);
  return (
    <Canvas
      camera={{ fov: 40, position: [0, 1.0, 4.2] }}
      dpr={[1, 1.5]}
      gl={{ preserveDrawingBuffer: capture }}
      style={{ width: "100%", height: "100%" }}
      onCreated={({ camera }) => camera.lookAt(...LOOK_AT)}
    >
      <FiniLighting
        shadows={!compact}
        shadowScale={hasScene ? 7.2 : 4.6}
        shadowOpacity={hasScene ? 0.34 : 0.26}
        shadowBlur={hasScene ? 2.2 : 2.6}
        sparkles={!compact}
        sparkleCount={14}
        env={!compact}
      />
      <Suspense fallback={null}>
        <FiniModel key={tokenId} tokenId={tokenId} clip={resolvedClip} timeScale={timeScale} mood={mood} compact={compact} workout={workout} rigRef={rigRef} fit />
      </Suspense>
      {/* A clip with its own prop scene shouldn't also get a loose contextual
          prop (e.g. a watching-tv Fini + a stray balloon) — show one or the other. */}
      {!clipHasScene(resolvedClip) && <FiniProp kind={prop} />}
      {/* Auto-attach the clip's full prop scene in discovery, not just the lab. */}
      <FiniClipScene clip={resolvedClip} rigRef={rigRef} />
      {(rain || isRaining(weather)) && <FiniRain surface={rainSurface} />}
      {fireworks && <FiniFireworks />}
      {sunny && <FiniSunbeams />}
      {cold && <FiniCold />}
      {storm && <FiniStorm />}
      {vomit && <FiniVomit rigRef={rigRef} />}
      {/* Gentle mood aura (showcase views only). Skipped in the cold or a storm, which bring their own light. */}
      {aura && !cold && !storm && <FiniMoodAura mood={bodyMood} />}
      {toy && <FiniToys action={toy} rigRef={rigRef} />}
      {play && <FiniPlayItems rigRef={rigRef} play={play} />}
      {interactive && <OrbitControls makeDefault enablePan={false} enableZoom={false} target={LOOK_AT} minPolarAngle={Math.PI * 0.3} maxPolarAngle={Math.PI * 0.52} minAzimuthAngle={-0.9} maxAzimuthAngle={0.9} enableDamping dampingFactor={0.12} />}
    </Canvas>
  );
}
