import { expect, test } from "vitest";
import { ALL_MOOD_CLIP_URLS, moodClipPool } from "./finiAssets";
import { WEATHER_CLIPS, aboutWeather, isRaining, pageSky, weatherKind } from "./weather";

const kind = (code: number, tempC = 12, more = {}) => weatherKind({ code, tempC, ...more });

test("every Open-Meteo code has its own weather", () => {
  expect([0, 1, 2, 3, 45, 51, 61, 65, 66, 71, 75, 80, 82, 85, 86, 95, 96, 99].map((c) => kind(c))).toEqual([
    "clear", "clear", "partly", "grey", "fog", "drizzle", "rain", "downpour", "ice", "snow", "heavy-snow",
    "rain", "downpour", "snow", "heavy-snow", "storm", "hail", "hail",
  ]);
});
test("a clear night is not sunny, and wind, heat and frost are noticed", () => {
  expect(kind(0, 12, { isDay: false })).toBe("clear-night");
  expect(kind(3, 12, { gustKmh: 70 })).toBe("wind");
  expect(kind(0, 34)).toBe("hot");
  expect(kind(1, -4)).toBe("frost");
  expect(kind(61, 34, { gustKmh: 70 })).toBe("rain");
});
test("rain never makes a Fini sad", () => {
  for (const code of [51, 61, 65, 80, 82, 66]) {
    expect(isRaining(kind(code))).toBe(true);
    expect(pageSky(kind(code))).toBe("rain");
    expect(["sad", "sick", "angry"]).not.toContain(aboutWeather(kind(code)).mood);
  }
});
test("every move a mood or the weather can ask for is one the site can load", () => {
  const clips = [...(["happy", "neutral", "sad", "sick"] as const).flatMap((m) => moodClipPool(m)), ...Object.values(WEATHER_CLIPS).flat()];
  for (const c of clips) expect(ALL_MOOD_CLIP_URLS.some((u) => u.endsWith(`/anim/${c}.glb`)), c).toBe(true);
});
