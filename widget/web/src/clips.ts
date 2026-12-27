/** The moves this app ships with. scripts/prepare.mjs reads the names from this file. */
import type { Mood } from "./native";

export const MOOD_CLIP: Record<Mood, string> = {
  thrilled: "fin_dance",
  happy: "fin_happy_idle2",
  calm: "fin_neutral_idle",
  sleepy: "fin_neutral_yawn",
  sad: "fin_mope",
  poorly: "fin_neutral_littlecold",
};
export const WAVE = "fin_wave", JUMP = "fin_happy_jump", EAT = "fin_custom_eat", CHEER = "fin_superhappy_jumpwave", SURPRISE = "fin_hugesurprise";

/** Where in the move the widget's little loop is taken from: start and length, in seconds. */
export const LOOP: Record<Mood | "love", { clip: string; from: number; length: number }> = {
  thrilled: { clip: "fin_dance", from: 1, length: 1.1 },
  happy: { clip: "fin_happy_idle2", from: 0.4, length: 1.2 },
  calm: { clip: "fin_neutral_idle", from: 0.5, length: 1.4 },
  sleepy: { clip: "fin_neutral_yawn", from: 0.5, length: 1.6 },
  sad: { clip: "fin_mope", from: 1, length: 1.6 },
  poorly: { clip: "fin_neutral_littlecold", from: 1, length: 1 },
  love: { clip: "fin_superhappy_jumpwave", from: 1, length: 0.9 },
};
