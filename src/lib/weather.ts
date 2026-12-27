/**
 * What the sky is doing, in the words a Fini needs. One place decides, so the page's sky, the
 * Fini's moves and what it says can never disagree about the weather.
 */
import type { FiniLiveMood } from "./finiMood";

export type WeatherKind =
  | "clear" | "clear-night" | "partly" | "grey" | "fog"
  | "drizzle" | "rain" | "downpour" | "storm" | "hail" | "ice"
  | "snow" | "heavy-snow" | "wind" | "hot" | "frost";

export interface WeatherNow { code: number; tempC: number; isDay?: boolean; windKmh?: number; gustKmh?: number }

/** Weather is not sadness: rain is cosy, snow is a treat. Only a storm or hail is a worry. */
const ABOUT: Record<WeatherKind, { icon: string; word: string; mood: FiniLiveMood }> = {
  clear: { icon: "☀️", word: "Sunny", mood: "happy" },
  "clear-night": { icon: "🌙", word: "Clear night", mood: "neutral" },
  partly: { icon: "⛅", word: "Sun and cloud", mood: "happy" },
  grey: { icon: "☁️", word: "Cloudy", mood: "neutral" },
  fog: { icon: "🌫️", word: "Foggy", mood: "neutral" },
  drizzle: { icon: "🌦️", word: "Drizzling", mood: "neutral" },
  rain: { icon: "🌧️", word: "Raining", mood: "neutral" },
  downpour: { icon: "🌧️", word: "Pouring", mood: "neutral" },
  storm: { icon: "⛈️", word: "Stormy", mood: "sad" },
  hail: { icon: "⛈️", word: "Hailing", mood: "sad" },
  ice: { icon: "🧊", word: "Freezing rain", mood: "neutral" },
  snow: { icon: "🌨️", word: "Snowing", mood: "happy" },
  "heavy-snow": { icon: "❄️", word: "Heavy snow", mood: "happy" },
  wind: { icon: "💨", word: "Windy", mood: "neutral" },
  hot: { icon: "🥵", word: "Hot", mood: "neutral" },
  frost: { icon: "🥶", word: "Freezing", mood: "neutral" },
};
export const aboutWeather = (kind: WeatherKind) => ABOUT[kind];

/** WMO weather codes, https://open-meteo.com/en/docs. Falling weather wins, then wind, then temperature. */
export function weatherKind({ code, tempC, isDay = true, windKmh = 0, gustKmh = 0 }: WeatherNow): WeatherKind {
  if (code === 96 || code === 99) return "hail";
  if (code >= 95) return "storm";
  if (code === 75 || code === 86) return "heavy-snow";
  if ((code >= 71 && code <= 77) || code === 85) return "snow";
  if (code === 56 || code === 57 || code === 66 || code === 67) return "ice";
  if (code === 65 || code === 82) return "downpour";
  if ((code >= 61 && code <= 63) || code === 80 || code === 81) return "rain";
  if (code >= 51 && code <= 55) return "drizzle";
  if (code === 45 || code === 48) return "fog";
  if (windKmh >= 40 || gustKmh >= 60) return "wind";
  if (tempC >= 30) return "hot";
  if (tempC <= 0) return "frost";
  if (code === 3) return "grey";
  if (code === 2) return isDay ? "partly" : "grey";
  return isDay ? "clear" : "clear-night";
}

export const isRaining = (k?: WeatherKind | null) => k === "drizzle" || k === "rain" || k === "downpour" || k === "ice";
export const isStormy = (k?: WeatherKind | null) => k === "storm" || k === "hail";
export const isCold = (k?: WeatherKind | null) => k === "frost" || k === "snow" || k === "heavy-snow" || k === "wind";

/** The painted sky behind a Fini's page only knows five skies. */
export function pageSky(k?: WeatherKind | null): "clear" | "cloudy" | "rain" | "snow" | "storm" {
  if (isStormy(k)) return "storm";
  if (isRaining(k)) return "rain";
  if (k === "snow" || k === "heavy-snow") return "snow";
  return k === "grey" || k === "fog" || k === "partly" || k === "wind" ? "cloudy" : "clear";
}

/** Moves that fit the weather. The rest use the moves that go with the mood. */
export const WEATHER_CLIPS: Partial<Record<WeatherKind, string[]>> = {
  frost: ["fin_neutral_littlecold", "fin_shiver"],
  ice: ["fin_neutral_littlecold", "fin_shiver"],
  wind: ["fin_neutral_littlecold", "fin_neutral_idle"],
  storm: ["fin_shiver", "fin_distresssway"],
  hail: ["fin_shiver", "fin_distresssway"],
  "clear-night": ["fin_neutral_yawn", "fin_neutral_sleepyeyes"],
  hot: ["fin_neutral_yawn", "fin_bored"],
};
