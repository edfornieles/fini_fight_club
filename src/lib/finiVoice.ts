/**
 * Fini Voice — playful, modern-Jellycat 1-line reactions for your companion.
 *
 * Designed as a kid-safe, zero-cost personality layer that turns structured
 * signals (weather, football results, Mars, time of day, care taps, battles)
 * into a tiny living creature's voice — no API bill and no open-ended chat risk.
 *
 * Future AI seam: set `VITE_FINI_AI_ENDPOINT` to a server-side proxy URL that
 * accepts POST `{ tokenId, name, mood, sourceId, subject, headline, care }` and
 * returns `{ line: string }`. Never put an LLM API key in the browser bundle.
 */
import type { CareAction } from "../components/FiniCare";
import type { FiniLiveMood } from "./finiMood";

export interface FiniVoiceInput {
  tokenId: number;
  name?: string;
  mood: FiniLiveMood;
  sourceId?: string | null;
  subject?: string | null;
  headline?: string | null;
  care?: CareAction | null;
  /** Bump to cycle to the next playful line on tap. */
  variant?: number;
}

const CARE_LINES: Record<CareAction, string[]> = {
  feed: [
    "Munch munch… tastes like sunshine!",
    "Is that a strawberry?! Best day ever.",
    "Save me a crumb for my pocket!",
    "Nom nom. Ten out of ten snack.",
  ],
  pet: [
    "Ehehe that tickles my ears!",
    "Okay fine, five more squishes.",
    "My heart just went boing-boing.",
    "Softest pats in the whole clearing.",
  ],
  play: [
    "Boing! Again, again!",
    "Watch my tiny victory wiggle!",
    "You caught me being bouncy.",
    "Playtime is officially my job now.",
  ],
};

const SOURCE_MOOD_LINES: Record<string, Partial<Record<FiniLiveMood, string[]>>> = {
  weather: {
    happy: [
      "Big sunny energy in {subject} today!",
      "Sunglasses on, worries off in {subject}.",
      "Certified picnic weather in {subject}.",
    ],
    neutral: [
      "Cozy jumper weather in {subject}.",
      "Cloud watching club is open in {subject}.",
      "Soft skies over {subject} — good for naps.",
    ],
    sad: [
      "Puddle alarm in {subject}! Bring wellies.",
      "I packed my tiny umbrella for {subject}.",
      "Snuggle indoors day in {subject}.",
    ],
    sick: [
      "Big grumbly storm in {subject}! Hide under the duvet.",
      "Whoa, wild sky over {subject} today.",
      "Holding onto my hat in {subject}!",
    ],
  },
  sports: {
    happy: [
      "{subject} won! I'm doing a kitchen-floor dance!",
      "Trophy vibes for {subject} today!",
      "Did you see {subject}?! So proud.",
    ],
    neutral: [
      "All square for {subject}. Deep breaths!",
      "Warming up my scarf for {subject}'s next match.",
      "Still cheering the loudest for {subject}.",
    ],
    sad: [
      "Rough one for {subject}… sending tiny hugs.",
      "I'm hiding behind the sofa after {subject}'s game.",
      "We'll bounce back next match, {subject}!",
    ],
  },
  mars: {
    happy: [
      "Sunny vibes all the way from Gale Crater!",
      "Dust is calm on Mars — floating around.",
      "Red Planet report: surprisingly cheerful.",
    ],
    neutral: [
      "Just chilling in a very chilly Mars breeze.",
      "Beep boop. Normal dusty day on Mars.",
      "Counting shiny red pebbles from afar.",
    ],
    sick: [
      "Big Martian dust storm! Goggles on!",
      "Dusty day on the Red Planet — coughing politely.",
    ],
  },
  daycycle: {
    happy: [
      "Good morning! Stretch those tiny paws!",
      "Peak bounce hours — let's make something fun.",
      "Sun's up and my ears are perked!",
    ],
    neutral: [
      "Golden hour loaf mode activated.",
      "Winding down with a warm imaginary cocoa.",
      "Slow, squishy afternoon vibes.",
    ],
    sad: [
      "Yawn… getting super sleepy now.",
      "Tiny blanket, big snooze coming up.",
      "Shhh, it's nearly plushie bedtime.",
    ],
  },
  game: {
    happy: [
      "Our squad is on a roll!",
      "High-five! The clearing loves us.",
      "Undefeated snack-and-bonk energy.",
    ],
    neutral: [
      "Ready for a quick clearing duel anytime!",
      "Warming up my little battle hops.",
    ],
    sad: [
      "Rematch soon? I've been practising my wiggle.",
      "Tough battles make fluffy champions.",
    ],
  },
};

const FALLBACK_BY_MOOD: Record<FiniLiveMood, string[]> = {
  happy: [
    "Tap me for a tiny wiggle!",
    "Just hanging out being soft and bouncy.",
    "Link me to your weather or team!",
    "I'm saving the best seat on your screen.",
  ],
  neutral: [
    "Blissfully squishy right now.",
    "Thinking about strawberries and clouds.",
    "Just vibing in my little pastel pocket.",
  ],
  sad: [
    "Could really use a snack or a pat.",
    "Little bit droopy today — tap to cheer me up.",
    "Sending myself under a fuzzy blanket.",
  ],
  angry: [
    "Harumph! Very tiny grump in progress.",
    "Huffing gently until further notice.",
  ],
  sick: [
    "Feeling a bit stormy — soup please?",
    "Resting my tiny head for a minute.",
  ],
};

function pick(list: string[], seed: number): string {
  const i = Math.abs(Math.floor(seed)) % list.length;
  return list[i];
}

/** Deterministic-but-varied voice line that changes smoothly over time or on tap. */
export function finiVoiceLine(input: FiniVoiceInput): string {
  const hourBucket = Math.floor(Date.now() / (60 * 60 * 1000));
  const seed = input.tokenId * 13 + hourBucket + (input.variant ?? 0);

  if (input.care) {
    return pick(CARE_LINES[input.care], seed + (input.variant ?? 1) * 7);
  }

  const subject = input.subject?.trim() || "your world";
  const bySource = input.sourceId ? SOURCE_MOOD_LINES[input.sourceId]?.[input.mood] : undefined;
  const line = bySource?.length
    ? pick(bySource, seed)
    : pick(FALLBACK_BY_MOOD[input.mood] ?? FALLBACK_BY_MOOD.happy, seed);

  return line.replace(/\{subject\}/g, subject);
}

const AI_ENDPOINT = import.meta.env.VITE_FINI_AI_ENDPOINT as string | undefined;

/** True when a server-side AI voice proxy is configured. */
export const FINI_AI_VOICE_ENABLED = !!AI_ENDPOINT;

/**
 * Optional server-backed AI voice line. Always falls back to `finiVoiceLine`
 * cleanly if unconfigured, slow, offline, or returning invalid data.
 */
export async function fetchFiniVoiceLine(
  input: FiniVoiceInput,
  signal?: AbortSignal,
): Promise<string> {
  const local = finiVoiceLine(input);
  if (!AI_ENDPOINT) return local;
  try {
    const res = await fetch(AI_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tokenId: input.tokenId,
        name: input.name,
        mood: input.mood,
        sourceId: input.sourceId ?? null,
        subject: input.subject ?? null,
        headline: input.headline ?? null,
        care: input.care ?? null,
      }),
      signal: signal ?? AbortSignal.timeout(3500),
    });
    if (!res.ok) return local;
    const data = (await res.json()) as { line?: unknown };
    if (typeof data.line === "string" && data.line.trim().length > 0) {
      return data.line.trim().slice(0, 120);
    }
    return local;
  } catch {
    return local;
  }
}
