// Per-token character models/animations are served from an R2 bucket that
// sends no CORS header, so browsers can't fetch it cross-origin. We proxy it
// through the app at same-origin `/fini-assets` (vite dev proxy + vercel
// rewrite — see vite.config.ts and vercel.json), which adds no CORS problem.
// Override with VITE_FINI_ASSETS_URL to point at a CORS-enabled CDN directly.
const BASE = ((import.meta.env.VITE_FINI_ASSETS_URL as string | undefined) ??
  "/fini-assets").replace(/\/$/, "");
/** New specials (numbers above 9,999) come with the website, in public/characters. */
export const finiModelUrl = (t: number | string) => (Number(t) > 9_999 ? asset(`/characters/${t}.glb`) : `${BASE}/characters/${t}.glb`);
export const finiCharacterInfoUrl = (t: number | string) => `${BASE}/characters_info/${t}.json`;
export type FiniCharacterInfo = { family?: string; frequency?: string; clan?: string; background?: string };
export const FINI_ANIMATIONS_URL = `${BASE}/animations/all_animations-opt.glb`;
export const FINI_IDLE_CLIP = "fin_happy_idle";

// Mood idle clips converted from the original rig FBX (Finiliar Storage drive)
// and bundled locally. Same Fin_Bone_* skeleton as the characters → retarget
// onto any token. `happy` uses the character GLB's own baked fin_happy_idle.
import { asset } from "./assetUrl";
// Verified clips retargeted onto the character rig (the direct-export sad/
// supersad idles exploded — only neutral survived; sad/very-sad use the
// expressive retargeted clips that render clean).
export const FINI_MOOD_IDLE_URL: Record<"happy" | "neutral" | "sad" | "sick", { url: string; clip: string }> = {
  happy:   { url: asset("/anim/fin_dance.glb"),        clip: "fin_dance" },
  neutral: { url: asset("/anim/fin_neutral_idle.glb"), clip: "fin_neutral_idle" },
  sad:     { url: asset("/anim/fin_mope.glb"),         clip: "fin_mope" },
  sick:    { url: asset("/anim/fin_neardead.glb"),     clip: "fin_neardead" },
};

// Full verified clip library, grouped by mood tier. Each Fini draws a random
// clip from its tier (deterministic per token) so the collection feels alive —
// no two sad Finis do the exact same thing. `upright` flags clips that read at
// thumbnail size (the prone collapse anims only suit the big viewer / arena).
type MoodClip = { clip: string; upright: boolean };
const m = (name: string, upright = true): MoodClip => ({ clip: name, upright });
export const MOOD_CLIP_SETS: Record<"happy" | "neutral" | "sad" | "sick", MoodClip[]> = {
  // Scene clips (watchingtv → TV, butterfly → forest, walk → texting)
  // auto-attach their props via FiniClipScene; VFX clips (shiver/cloud/throwstorm)
  // auto-attach cold/storm in FiniStage. Reclining/dramatic clips — and walk cycles,
  // which turn side-on and stroll out of a small frame — are upright:false so
  // thumbnails and the home-screen widget skip them.
  // fin_*_flying made in-place (pelvis translation flattened in flyfix) so it
  //  stays framed — see [[project_discovery_emotes]].
  happy:   [m("fin_happy_idle2"), m("fin_happy_jump"), m("fin_happy_workout"), m("fin_dance"), m("fin_dancingwithstars"), m("fin_happy_dancesequence"), m("fin_hugesurprise"), m("fin_happy_watchingtv", false), m("fin_happy_butterfly"), m("fin_happy_walk", false), m("fin_happy_flying"), m("fin_happy_jumpwave"), m("fin_superhappy_jumpwave")],
  neutral: [m("fin_neutral_jump"), m("fin_wave"), m("fin_neutral_workout"), m("fin_neutral_idle"), m("fin_neutral_idle2"), m("fin_bored"), m("fin_hungrystomach"), m("fin_neutral_watchingtv", false), m("fin_neutral_walk", false), m("fin_neutral_flying"), m("fin_neutral_wave"), m("fin_neutral_yawn"), m("fin_neutral_sleepyeyes"), m("fin_neutral_butterfly")],
  sad:     [m("fin_mope"), m("fin_angry"), m("fin_cough"), m("fin_distresssway"), m("fin_shiver"), m("fin_cloud"), m("fin_neutral_littlecold"), m("fin_supersad_idle"), m("fin_supersad_laying", false)],
  sick:    [m("fin_neardead", false), m("fin_raincrying", false), m("fin_raindesperate", false), m("fin_rollingaroundtherain", false), m("fin_banginghead", false), m("fin_throwstorm", false), m("fin_vomit_badly_floor", false), m("fin_vomit_little_floor", false), m("fin_vomit_badly", false), m("fin_dying", false)],
};

// Workout-themed mood: the coin's performance "over a time period" reads as a
// training session — winning trains hard and happy, losing struggles, crashing
// ends up collapsed on the floor. The COMPLETE authentic set (all four moods
// from the original workout animations, sad/supersad rescued via the
// assimp→GLB→object-retarget pipeline in scripts/retarget_assimp.py).
export const WORKOUT_MOOD_CLIP: Record<"happy" | "neutral" | "sad" | "sick", string> = {
  happy:   "fin_happy_workout",
  neutral: "fin_neutral_workout",
  sad:     "fin_sad_workout",
  sick:    "fin_supersad_workout",
};
// Cute mode keeps every Fini child-friendly: no vomiting, dying, or near-dead
// collapse, and no angry outburst standing in for "sad". "Sick" softens to
// gentle under-the-weather gloom. These pools are all upright and framed, so a
// down Fini still reads as a sweet, sorry-for-itself pet — never distressing.
const CUTE_MOOD_OVERRIDE: Partial<Record<"happy" | "neutral" | "sad" | "sick", MoodClip[]>> = {
  sad:  [m("fin_mope"), m("fin_cough"), m("fin_distresssway"), m("fin_shiver"), m("fin_cloud"), m("fin_neutral_littlecold"), m("fin_supersad_idle")],
  sick: [m("fin_mope"), m("fin_cough"), m("fin_shiver"), m("fin_cloud"), m("fin_neutral_littlecold"), m("fin_supersad_idle"), m("fin_distresssway")],
};

// Every clip GLB url (deduped) — FiniModel loads the whole set once (cached
// globally by drei) so any token can play any mood clip.
export const ALL_MOOD_CLIP_URLS: string[] = Array.from(new Set([
  // A clip missing from this list falls back to the happy idle in FiniModel, so every pool
  // a mood can draw from has to be here. Files load one at a time, when a Finiboo plays them.
  ...[...MOOD_CLIP_SETS.happy, ...MOOD_CLIP_SETS.neutral, ...Object.values(CUTE_MOOD_OVERRIDE).flat()].map(c => asset(`/anim/${c.clip}.glb`)),
  ...[WORKOUT_MOOD_CLIP.happy, WORKOUT_MOOD_CLIP.neutral].map(c => asset(`/anim/${c}.glb`)),
  // Interaction clips authored in Blender (scripts/anim/make_clips.py).
  asset("/anim/fin_custom_catch_throw.glb"),
  asset("/anim/fin_custom_walk.glb"), asset("/anim/fin_custom_run.glb"),
  asset("/anim/fin_custom_eat.glb"), asset("/anim/fin_custom_fedup.glb"),
  asset("/anim/fin_custom_faces.glb"),
  asset("/anim/fin_custom_slumber.glb"), asset("/anim/fin_custom_nestle.glb"),
]));
/** Catch-and-throw timing, in seconds (must match make_clips.py: f22 / f54 / 78 frames @30fps). */
/** Eating: the treat is held at the paws and loses a bite at each chomp. */
export const EAT = { clip: "fin_custom_eat", bites: [22 / 30, 34 / 30, 46 / 30], length: 90 / 30 };
export const CATCH_THROW = { clip: "fin_custom_catch_throw", catchAt: 22 / 30, releaseAt: 54 / 30, length: 78 / 30 };

// Deterministic per-token pick from a mood tier. `compact` thumbnails restrict
// to upright clips (very-sad falls back to the upright sad set).
function moodHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function moodClipPool(mood: "happy" | "neutral" | "sad" | "sick", compact = false): string[] {
  let pool = CUTE_MOOD_OVERRIDE[mood] ?? MOOD_CLIP_SETS[mood];
  if (compact) {
    pool = pool.filter(c => c.upright);
    if (!pool.length) pool = MOOD_CLIP_SETS.sad.filter(c => c.upright);
  }
  return pool.length ? pool.map(c => c.clip) : [FINI_MOOD_IDLE_URL[mood].clip];
}

export function pickMoodClip(tokenId: number | string, mood: "happy" | "neutral" | "sad" | "sick", compact: boolean): string {
  const pool = moodClipPool(mood, compact);
  return pool[moodHash(String(tokenId) + mood) % pool.length];
}

/** Quiet, poetic activity label for a clip — makes the habitat feel inhabited. */
export function clipActivityLabel(clip: string): string {
  if (/watchingtv/i.test(clip)) return "Watching a bit of TV";
  if (/butterfly/i.test(clip)) return "Chasing a butterfly";
  if (/flying/i.test(clip)) return "Floating gently";
  if (/jumpwave/i.test(clip)) return "Waving hello";
  if (/dance/i.test(clip)) return "Having a little dance";
  if (/workout/i.test(clip)) return "Stretching it out";
  if (/walk/i.test(clip)) return "Pacing about";
  if (/yawn/i.test(clip)) return "Having a big yawn";
  if (/sleepy/i.test(clip)) return "Getting a little sleepy";
  if (/hungry/i.test(clip)) return "Thinking about snacks";
  if (/wave/i.test(clip)) return "Saying hi";
  if (/shiver|littlecold/i.test(clip)) return "Feeling a bit chilly";
  if (/cloud/i.test(clip)) return "Under a small cloud";
  if (/cough/i.test(clip)) return "Sniffly little mood";
  if (/mope|supersad|distress/i.test(clip)) return "Having a quiet moment";
  if (/bored/i.test(clip)) return "Daydreaming";
  if (/surprise/i.test(clip)) return "Spotted something shiny";
  return "Just hanging out";
}
// Battle-state → clip map (from the working reference build battles.pixelsolve.net):
export const FINI_STATE_CLIPS = { start:"fin_battle_A1", idle:"fin_battle_C1", attack:"fin_battle_B1", defend:"fin_battle_D3", winner:"fin_battle_F2", loser:"fin_battle_F3" } as const;
export const FINI_BATTLE_CLIPS = ["fin_battle_A1","fin_battle_A1_B1","fin_battle_A1_B2","fin_battle_A1_B3","fin_battle_B1","fin_battle_B1_C1","fin_battle_B1_C2","fin_battle_B2","fin_battle_B2_C1","fin_battle_B2_C2","fin_battle_B3","fin_battle_B3_C1","fin_battle_B3_C2","fin_battle_C1","fin_battle_C1_B1","fin_battle_C1_B2","fin_battle_C1_B3","fin_battle_C1_D2","fin_battle_C1_E1","fin_battle_C2","fin_battle_C2_B1","fin_battle_C2_B2","fin_battle_C2_B3","fin_battle_C2_D3","fin_battle_C2_E2","fin_battle_D1","fin_battle_D1_C1","fin_battle_D1_D1","fin_battle_D1_F1","fin_battle_D1_F2","fin_battle_D2","fin_battle_D2_C2","fin_battle_D2_D2","fin_battle_D2_E1","fin_battle_D2_F3","fin_battle_D3","fin_battle_D3_D3","fin_battle_D3_E2","fin_battle_D3_F3","fin_battle_E1","fin_battle_E1_D1","fin_battle_E2","fin_battle_E2_D2","fin_battle_F2","fin_battle_F3","fin_battle_SP1","fin_battle_SP1_env","fin_battle_SP2"] as const;
