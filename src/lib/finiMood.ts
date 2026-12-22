/**
 * Live-price mood, mirroring the original Finiliar mechanism.
 *
 * Researched from the ERC-721 at 0x5a0121a0a21232ec0d024dab9017314509026480:
 * tokenURI → https://api-public.finiliar.com/metadata/<id>, which serves
 * `latestDelta` (percent move of the token's Family currency over its
 * Frequency window — Hourly / Twice Daily / Daily / Weekly / Monthly) and
 * swaps the rendered animation to match: "happy and buoyant when the currency
 * they are linked to does well, and sad or even sick when it performs poorly."
 *
 * Our 3D pipeline currently ships one clip per character (fin_happy_idle), so
 * until mood clips are sourced we express mood through playback speed — a
 * sick Fini idles in slow motion, a happy one is bouncy.
 */

export type FiniLiveMood = "happy" | "neutral" | "sad" | "angry" | "sick";

/** `deltaPct` is in percent units (0.98 → +0.98%), as served by the API. */
export function moodFromDeltaPct(deltaPct: number): FiniLiveMood {
  if (deltaPct <= -5) return "sick";
  if (deltaPct <= -0.5) return "sad";
  if (deltaPct >= 0.5) return "happy";
  return "neutral";
}

export const MOOD_META: Record<FiniLiveMood, { emoji: string; label: string; timeScale: number }> = {
  happy:   { emoji: "😊", label: "Happy",   timeScale: 1.25 },
  neutral: { emoji: "😐", label: "Neutral", timeScale: 1.0 },
  sad:     { emoji: "🙁", label: "Sad",     timeScale: 0.55 },
  angry:   { emoji: "😠", label: "Angry",   timeScale: 0.7 },
  sick:    { emoji: "🤒", label: "Sick",    timeScale: 0.3 },
};

/**
 * Playback speed that varies *within* a mood by the size of the move, so two
 * windows in the same bucket still read differently — a +2% day is a calm happy,
 * a +15% week is an energetic one; a −6% month limps, a −40% year barely moves.
 * Bigger gains speed up; bigger losses slow further. Clamped to a sane range.
 */
export function moodTimeScale(mood: FiniLiveMood, deltaPct: number): number {
  const base = MOOD_META[mood].timeScale;
  const mag = Math.min(Math.abs(deltaPct) / 25, 1); // 0 at flat → 1 at ±25%+
  const factor = deltaPct >= 0 ? 1 + mag * 0.4 : 1 - mag * 0.2;
  // Lively floor: a down/sick Fini should still clearly animate (its mood reads
  // from the clip + face, not from being nearly frozen). Never below ~0.7×.
  return Math.max(0.7, Math.min(1.8, base * factor));
}

export function fmtUsd(p: number): string {
  if (p >= 1000) return "$" + p.toLocaleString(undefined, { maximumFractionDigits: 0 });
  if (p >= 1) return "$" + p.toFixed(2);
  return "$" + p.toFixed(4);
}

export function fmtDeltaPct(d: number): string {
  return `${d >= 0 ? "+" : ""}${d.toFixed(2)}%`;
}
