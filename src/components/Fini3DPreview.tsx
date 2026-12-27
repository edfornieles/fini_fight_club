import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { ArenaErrorBoundary } from "./three/ArenaErrorBoundary";
import { MOOD_META, type FiniLiveMood } from "../lib/finiMood";
import { CUTE_MODE } from "../config/cuteMode";
import type { FiniPropKind } from "./three/FiniProps";
import type { WeatherKind } from "../lib/weather";
import type { FiniToyAction } from "./three/FiniToys";
import type { PlayHandlers } from "./three/FiniPlayItems";

// Lazy so three.js stays out of the landing/explore bundle until a Fini is viewed.
const FiniStage = lazy(() => import("./three/FiniStage"));

/**
 * Animated 3D preview of a single Fini, sized to fill its (position: relative)
 * parent. Progressive: `fallback` (the old MP4/GIF) renders while the GLB
 * loads and stays if WebGL or the asset fails, so the panel never goes blank.
 *
 * `interactive: false` disables drag-to-rotate AND pointer events entirely so
 * thumbnails inside buttons/cards don't swallow clicks.
 *
 * Viewport-gated: the WebGL canvas only mounts when the card scrolls on screen
 * (and unmounts when it leaves), so a wallet collection of hundreds of Finis
 * never spawns hundreds of live GL contexts — only the visible handful render.
 */
export function Fini3DPreview({ tokenId, clip, fallback, interactive = true, mood, workout = false, timeScale, prop, rain, rainSurface, fireworks, sunny, aura, toy, play, capture, weather }: {
  tokenId: string | number;
  /** Optional explicit clip override (lets the habitat cycle living behaviors). */
  clip?: string;
  fallback?: ReactNode;
  interactive?: boolean;
  /** Live price mood — drives the body clip, face, and playback speed. */
  mood?: FiniLiveMood;
  /** Performance view: mood reads as a workout (Explore). */
  workout?: boolean;
  /** Explicit playback speed (overrides the mood default) — lets the magnitude
   *  of the move modulate intensity within a mood. */
  timeScale?: number;
  play?: PlayHandlers;
  /** Keep each frame readable, so the page can turn it into a picture. */
  capture?: boolean;
  /** Optional emote/seasonal accessory beside the Fini. */
  prop?: FiniPropKind | null;
  /** Rain VFX (drops + floor ripples + droplets on the body). */
  rain?: boolean;
  /** Rain palette for contrast on light vs dark backgrounds. */
  rainSurface?: "light" | "dark";
  /** Happy fireworks behind the Fini (dance / happy). */
  fireworks?: boolean;
  /** Super-sunny environment — warm god-ray shafts + dust motes. */
  sunny?: boolean;
  /** The real weather this Fini is linked to: the only thing that makes it rain, blow or storm here. */
  weather?: WeatherKind | null;
  /** Gentle mood aura (showcase views): happy glows, sad/sick get a dim blue halo. */
  aura?: boolean;
  /** Triggered 3D toy / snack toss in the Fini's own room. */
  toy?: FiniToyAction | null;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  // Cute mode is 3D only: the old GIF/MP4 shows if the model fails, not while it loads.
  const loading = CUTE_MODE ? null : (fallback ?? null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => setVisible(e.isIntersecting),
      { rootMargin: "200px" },  // warm up just before it scrolls in
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={hostRef} style={{ position: "absolute", inset: 0, ...(interactive || play ? {} : { pointerEvents: "none" as const }) }}>
      {visible ? (
        <ArenaErrorBoundary fallback={fallback} resetKey={tokenId}>
          <Suspense fallback={loading}>
            <div style={{ position: "absolute", inset: 0 }}>
              <FiniStage tokenId={tokenId} clip={clip} interactive={interactive} timeScale={timeScale ?? (mood ? MOOD_META[mood].timeScale : 1)} mood={mood} compact={!interactive} workout={workout} prop={prop} rain={rain} rainSurface={rainSurface} fireworks={fireworks} sunny={sunny} aura={aura} toy={toy} play={play} capture={capture} weather={weather} />
            </div>
          </Suspense>
        </ArenaErrorBoundary>
      ) : (
        loading
      )}
    </div>
  );
}
