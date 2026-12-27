/** Made-up forecasts for the tests, in the shape Open-Meteo sends. */
import { DAYS, type Forecast } from "./forecast";

export type Kind = { code: number; lo: number; hi: number; chance: number; mm?: number; /** Hours it falls. */ wet?: [number, number]; gust?: number; cloud?: number };
export const DRY: Kind = { code: 1, lo: 2, hi: 8, chance: 5, cloud: 20 };

/** `first` is yesterday's date. Days after the ones given are dry. */
export function made(first: string, kinds: Kind[], hour: number, zone = "Europe/London", offset = 0): Forecast {
  const n = DAYS + 1, days = Array.from({ length: n }, (_, i) => kinds[i] ?? DRY), date = (i: number) => new Date(Date.parse(`${first}T12:00Z`) + i * 86_400_000).toISOString().slice(0, 10);
  const hours = days.flatMap((k, d) => Array.from({ length: 24 }, (_, h) => {
    const falls = !!k.mm && h >= (k.wet?.[0] ?? 0) && h < (k.wet?.[1] ?? 24), t = k.lo + ((k.hi - k.lo) * (1 + Math.cos(((h - 14) * Math.PI) / 12))) / 2, snow = k.code >= 71 && k.code <= 77, wind = (k.gust ?? 20) * 0.6;
    return { time: `${date(d)}T${String(h).padStart(2, "0")}:00`, t, feels: t - 3, p: falls ? k.chance : Math.min(k.chance, 10), mm: falls ? k.mm! / ((k.wet?.[1] ?? 24) - (k.wet?.[0] ?? 0)) : 0, snow: falls && snow ? k.mm! / ((k.wet?.[1] ?? 24) - (k.wet?.[0] ?? 0)) : 0, code: falls || !k.mm ? k.code : 3, cloud: k.cloud ?? 90, wind, gust: k.gust ?? 20 };
  })), at = hours[24 + hour], of = <T,>(f: (h: (typeof hours)[number]) => T) => hours.map(f);
  return {
    timezone: zone, utc_offset_seconds: offset,
    current: { temperature_2m: at.t, apparent_temperature: at.feels, precipitation: at.mm, snowfall: at.snow, weather_code: at.code, cloud_cover: at.cloud, wind_speed_10m: at.wind, wind_gusts_10m: at.gust, wind_direction_10m: 225, relative_humidity_2m: 80 },
    hourly: { time: of((h) => h.time), temperature_2m: of((h) => h.t), apparent_temperature: of((h) => h.feels), precipitation_probability: of((h) => h.p), precipitation: of((h) => h.mm), snowfall: of((h) => h.snow), weather_code: of((h) => h.code), cloud_cover: of((h) => h.cloud), visibility: of((h) => (h.code === 45 ? 400 : 20000)), wind_speed_10m: of((h) => h.wind), wind_gusts_10m: of((h) => h.gust), wind_direction_10m: of(() => 225), relative_humidity_2m: of(() => 80), uv_index: hours.map((_, i) => (i % 24 > 9 && i % 24 < 15 ? 1 : 0)) },
    daily: { time: days.map((_, i) => date(i)), sunrise: days.map((_, i) => `${date(i)}T08:06`), sunset: days.map((_, i) => `${date(i)}T15:58`), weather_code: days.map((k) => k.code), temperature_2m_max: days.map((k) => k.hi), temperature_2m_min: days.map((k) => k.lo), precipitation_sum: days.map((k) => k.mm ?? 0), precipitation_probability_max: days.map((k) => k.chance), snowfall_sum: days.map((k) => (k.code >= 71 && k.code <= 77 ? k.mm ?? 0 : 0)), wind_speed_10m_max: days.map((k) => (k.gust ?? 20) * 0.6), wind_gusts_10m_max: days.map((k) => k.gust ?? 20), sunshine_duration: days.map((k) => (1 - (k.cloud ?? 90) / 100) * 8 * 3600), uv_index_max: days.map(() => 1) },
  };
}
/** Sunday 27 December 2026 in Leeds, with a wet Monday, a snowy Wednesday and a storm on Friday. */
export const week = (hour: number) => made("2026-12-26", [
  { code: 61, lo: 4, hi: 9, chance: 90, mm: 6, wet: [6, 12] }, DRY, { code: 63, lo: 5, hi: 10, chance: 80, mm: 9, wet: [14, 19] }, { ...DRY, code: 45 },
  { code: 73, lo: -2, hi: 1, chance: 75, mm: 6, wet: [3, 10] }, { ...DRY, lo: -4, hi: 3, code: 0 }, { code: 95, lo: 6, hi: 11, chance: 85, mm: 14, wet: [16, 21], gust: 85 }, { ...DRY, hi: 12, cloud: 5 },
], hour);
