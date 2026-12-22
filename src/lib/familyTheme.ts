/**
 * Cute family themes.
 *
 * The 10 coin "families" (BTC, ETH, …) only add a small ±8% advantage cycle in
 * combat — the real matchup math is driven by a Fini's CLAN (see familyRoles.ts).
 * So in cute mode we relabel the families to cute themes for DISPLAY ONLY; the
 * underlying family codes in data and combat are untouched.
 */
import { CUTE_MODE } from "../config/cuteMode";

export interface FamilyTheme {
  name: string;
  emoji: string;
  color: string;
}

/**
 * Cute theme per coin family code. Each one matches what every clan in that
 * family really looks like: BNB are all dragons, UNI all have a unicorn horn,
 * AVAX are bubbly sweets, MATIC are mushrooms, LINK are sun, moon and cloud.
 */
export const CUTE_FAMILY: Record<string, FamilyTheme> = {
  BTC:   { name: "Keeplings",    emoji: "🏰", color: "#f7931a" }, // medieval / castle
  ETH:   { name: "Starpuffs",    emoji: "🚀", color: "#6366f1" }, // space
  SOL:   { name: "Bleepers",     emoji: "👾", color: "#14b8a6" }, // sci-fi
  DOGE:  { name: "Woofers",      emoji: "🐶", color: "#c2a633" }, // puppies
  BNB:   { name: "Drakelings",   emoji: "🐲", color: "#f0b90b" }, // dragons
  LINK:  { name: "Skylings",     emoji: "🌙", color: "#4f9be8" }, // sun, moon and clouds
  AVAX:  { name: "Gumdrops",     emoji: "🍬", color: "#ff8a7a" }, // bubbly sweets
  UNI:   { name: "Sparklehorns", emoji: "🦄", color: "#f472b6" }, // unicorns
  MATIC: { name: "Toadstools",   emoji: "🍄", color: "#a78bfa" }, // mushrooms
  XTZ:   { name: "Mosslings",    emoji: "🌲", color: "#34d399" }, // forest
};

/** Display name for a family code — cute theme in cute mode, raw code otherwise. */
export function familyLabel(code: string | undefined | null): string {
  if (!code) return "Finiliar";
  if (CUTE_MODE) return CUTE_FAMILY[code]?.name ?? code;
  return code;
}

/** Emoji for a family code (cute mode only; empty string otherwise). */
export function familyEmoji(code: string | undefined | null): string {
  if (!code || !CUTE_MODE) return "";
  return CUTE_FAMILY[code]?.emoji ?? "";
}

/** Theme color for a family code, with a caller-supplied fallback. */
export function familyColor(code: string | undefined | null, fallback = "#999"): string {
  if (code && CUTE_FAMILY[code]) return CUTE_FAMILY[code].color;
  return fallback;
}
