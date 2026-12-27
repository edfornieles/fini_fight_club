/** The moods a Fini can show, and how each one looks. */

export type FiniLiveMood = "happy" | "neutral" | "sad" | "angry" | "sick";

export const MOOD_META: Record<FiniLiveMood, { emoji: string; label: string; timeScale: number }> = {
  happy:   { emoji: "😊", label: "Happy",   timeScale: 1.25 },
  neutral: { emoji: "😐", label: "Neutral", timeScale: 1.0 },
  sad:     { emoji: "🙁", label: "Sad",     timeScale: 0.55 },
  angry:   { emoji: "😠", label: "Angry",   timeScale: 0.7 },
  sick:    { emoji: "🤒", label: "Sick",    timeScale: 0.3 },
};
