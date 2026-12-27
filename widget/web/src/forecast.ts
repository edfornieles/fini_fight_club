/** The real forecast for a town, hour by hour. Open-Meteo.com, the same place Sources.java reads the sky from. */
const HOURLY = ["temperature_2m", "apparent_temperature", "precipitation_probability", "precipitation", "snowfall", "weather_code", "cloud_cover", "visibility", "wind_speed_10m", "wind_gusts_10m", "wind_direction_10m", "relative_humidity_2m", "uv_index"] as const;
const DAILY = ["weather_code", "temperature_2m_max", "temperature_2m_min", "precipitation_sum", "precipitation_probability_max", "snowfall_sum", "wind_speed_10m_max", "wind_gusts_10m_max", "sunshine_duration", "sunrise", "sunset", "uv_index_max"] as const;
const CURRENT = ["temperature_2m", "apparent_temperature", "precipitation", "snowfall", "weather_code", "cloud_cover", "wind_speed_10m", "wind_gusts_10m", "wind_direction_10m", "relative_humidity_2m"] as const;

type Numbers = (number | null)[];
/** Days begin with yesterday. Every day has 24 hours in the lists, in the town's own time. */
export type Forecast = {
  timezone: string; utc_offset_seconds: number;
  current: Record<(typeof CURRENT)[number], number | null>;
  hourly: { time: string[] } & Record<(typeof HOURLY)[number], Numbers>;
  daily: { time: string[]; sunrise: string[]; sunset: string[] } & Record<Exclude<(typeof DAILY)[number], "sunrise" | "sunset">, Numbers>;
};
export type Town = { at: string; name: string; /** Two letters, when it is known. */ country?: string };
/** Fetches one page and reads it as JSON. On the phone Sources.java does it, and only for the two addresses below. */
export type Look = (url: string) => Promise<unknown>;

export const DAYS = 14;
export const FORECAST = "https://api.open-meteo.com/v1/forecast?", PLACES = "https://geocoding-api.open-meteo.com/v1/search?";

const kept = new Map<string, { until: number; f: Promise<Forecast> }>();
export function forecastFor(at: string, look: Look): Promise<Forecast> {
  const old = kept.get(at), [lat, lng] = at.split(",");
  if (old && old.until > Date.now()) return old.f;
  const f = look(`${FORECAST}latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}&current=${CURRENT}&hourly=${HOURLY}&daily=${DAILY}&past_days=1&forecast_days=${DAYS}&timezone=auto`).then((x) => {
    const got = x as Forecast;
    if (!got?.current || !got.hourly?.time?.length || !got.daily?.time?.length) throw new Error("no forecast");
    return got;
  });
  kept.set(at, { until: Date.now() + 10 * 60_000, f });
  f.catch(() => kept.delete(at));
  return f;
}

type Found = { latitude: number; longitude: number; name: string; country?: string; country_code?: string; feature_code?: string };
export async function places(name: string, look: Look, count = 1): Promise<(Town & { where: string; /** A whole country, not a town. */ whole?: boolean })[]> {
  const got = (await look(`${PLACES}count=${count}&name=${encodeURIComponent(name)}`)) as { results?: (Found & { admin1?: string })[] };
  return (got.results ?? []).map((p) => ({ at: `${p.latitude},${p.longitude}`, name: p.name, country: p.country_code, whole: /^PCL/.test(p.feature_code ?? ""), where: [p.admin1, p.country].filter(Boolean).join(", ") }));
}
