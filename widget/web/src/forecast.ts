/** The real forecast for a town, hour by hour. It asks in Open-Meteo.com's words, and gets its shape back.
 *  Only the simulator really asks them. In the app Sources.java answers, from MET Norway (Norway.java). */
const HOURLY = ["temperature_2m", "apparent_temperature", "precipitation_probability", "precipitation", "snowfall", "weather_code", "cloud_cover", "visibility", "wind_speed_10m", "wind_gusts_10m", "wind_direction_10m", "relative_humidity_2m", "uv_index"] as const;
const DAILY = ["weather_code", "temperature_2m_max", "temperature_2m_min", "precipitation_sum", "precipitation_probability_max", "snowfall_sum", "wind_speed_10m_max", "wind_gusts_10m_max", "sunshine_duration", "sunrise", "sunset", "uv_index_max"] as const;
const CURRENT = ["temperature_2m", "apparent_temperature", "precipitation", "snowfall", "weather_code", "cloud_cover", "wind_speed_10m", "wind_gusts_10m", "wind_direction_10m", "relative_humidity_2m"] as const;

type Numbers = (number | null)[];
/** Days begin with yesterday. Every day has 24 hours in the lists, in the town's own time. */
export type Forecast = {
  timezone: string; utc_offset_seconds: number;
  current: Record<(typeof CURRENT)[number], number | null> & { /** Norway only forecasts gusts near home, so elsewhere the app works them out from the wind. */ gusts_guessed?: boolean };
  hourly: { time: string[] } & Record<(typeof HOURLY)[number], Numbers>;
  daily: { time: string[]; sunrise: string[]; sunset: string[] } & Record<Exclude<(typeof DAILY)[number], "sunrise" | "sunset">, Numbers>;
};
export type Town = { at: string; name: string; /** Two letters, when it is known. */ country?: string };
/** Fetches one page and reads it as JSON. On the phone Sources.java does it, and only for the two addresses below. */
export type Look = (url: string) => Promise<unknown>;

/** Phone connections drop, so one failure gets a second try before anyone is told the forecast can't be reached. */
export const twice = (look: Look, wait = 1000): Look => (url) => look(url).catch(() => new Promise((r) => setTimeout(r, wait)).then(() => look(url)));

/** Today and the eight after it, which is as far as Norway looks. */
export const DAYS = 9;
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

type Found = { latitude: number; longitude: number; name: string; country?: string; country_code?: string; feature_code?: string; population?: number };
export async function places(name: string, look: Look, count = 1): Promise<(Town & { where: string })[]> {
  const got = (await look(`${PLACES}count=${count}&name=${encodeURIComponent(name)}`)) as { results?: (Found & { admin1?: string })[] };
  return (got.results ?? []).map((p) => ({ at: `${p.latitude},${p.longitude}`, name: p.name, country: p.country_code, where: [p.admin1, p.country].filter(Boolean).join(", ") }));
}

const bald = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const SHORT: Record<string, string> = { la: "Los Angeles", ny: "New York", sf: "San Francisco", vegas: "Las Vegas", philly: "Philadelphia", bali: "Denpasar", hk: "Hong Kong", kl: "Kuala Lumpur" };
/** Places too big for one answer. The map only knows towns, and would offer Cornwall in Pennsylvania. */
export const BIG = /^(uk|u k|gb|united kingdom|great britain|britain|england|scotland|wales|northern ireland|usa|us|america|united states|the states|uae|europe|asia|africa|scandinavia|middle east|caribbean|lake district|peak district|cotswolds|highlands|midlands|yorkshire dales|dales|east anglia|home counties|(north|south|east|west|mid)? ?(yorkshire|sussex|wales)|cornwall|devon|dorset|somerset|kent|surrey|essex|sussex|suffolk|norfolk|cumbria|lancashire|cheshire|derbyshire|hampshire|northumberland|yorkshire|wiltshire|gloucestershire|oxfordshire|shropshire|staffordshire|leicestershire|lincolnshire|nottinghamshire|warwickshire|worcestershire|herefordshire|hertfordshire|bedfordshire|buckinghamshire|berkshire|cambridgeshire|northamptonshire|merseyside|pembrokeshire|alabama|alaska|arizona|arkansas|california|colorado|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new (england|hampshire|jersey|mexico)|(north|south) (carolina|dakota)|ohio|oklahoma|oregon|pennsylvania|tennessee|texas|utah|vermont|virginia|west virginia|wisconsin|wyoming|new south wales|victoria|tasmania|ontario|british columbia|alberta|tuscany|provence|normandy|brittany|bavaria|andalusia|catalonia|sicily|sardinia|crete|alps|algarve|balearics|canaries|canary islands)$/;
/** The one they most likely mean: the right name first, then the one most people live in,
 *  leaning towards home: in Leeds, Newcastle isn't the one in Australia. */
export async function likely(name: string, look: Look, home = ""): Promise<(Town & { whole?: boolean }) | undefined> {
  const n = bald(name).replace(/^the /, "");
  if (BIG.test(n)) return { at: "", name: /^(uk|gb|usa|us|uae)$/.test(n) ? `The ${n.toUpperCase()}` : n.replace(/(^| )\p{L}/gu, (c) => c.toUpperCase()).replace(/^(?=.*(District|Highlands|Dales|Cotswolds|Midlands|Alps|Algarve|Balearics|Canaries|Islands|Counties|States|East|Caribbean)$)/, "The "), whole: true };
  const asked = SHORT[n] ?? name, got = ((await look(`${PLACES}count=10&name=${encodeURIComponent(asked)}`)) as { results?: Found[] }).results ?? [];
  const [lat, lon] = home.split(",").map(Number);
  const people = (p: Found) => (p.population ?? 0) * (Math.abs(p.latitude - lat) < 6 && Math.abs(p.longitude - lon) < 8 ? 8 : 1);
  const same = got.filter((p) => bald(p.name).replace(/ (upon|on|under|by) .+$/, "") === bald(asked).replace(/ (upon|on|under|by) .+$/, "")), town = same.filter((p) => !/^PCL/.test(p.feature_code ?? "")), from = town.some((p) => (p.population ?? 0) > 100_000) || !same.length ? town : same;
  const p = (from.length ? from : got).reduce<Found | undefined>((a, b) => (!a || (!!from.length && people(b) > people(a)) ? b : a), undefined);
  return p && { at: `${p.latitude},${p.longitude}`, name: p.name, country: p.country_code, whole: /^PCL/.test(p.feature_code ?? "") };
}
