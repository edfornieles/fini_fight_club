/** The simulated phone's weather. It reads the same real forecast as the phone does, the way Sources.java and Spell.java do: change both together. */
import { clock } from "./clock";
import { type Forecast, FORECAST, type Look, places } from "./forecast";
import type { Spell } from "./life";
import type { Config, Reading, Suggestion } from "./native";
import { desk, SKIES } from "./pretend";
import { partAt } from "../../../src/lib/dayparts";

const PAST = 60, ENOUGH = 5;
export const spotOf = (c?: Config) => { const [lat, lng] = (c?.value ?? "").split(",").map((v) => (v.trim() ? Number(v) : NaN)); return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null; };
export const livePlaces = (q: string, look: Look): Promise<Suggestion[]> => (q.trim().length < 2 ? Promise.resolve([]) : places(q.trim(), look, 6).then((all) => all.map((p) => ({ value: p.at, label: p.name, detail: p.where }))));

type Daily = { weather_code: number[]; temperature_2m_max: number[]; precipitation_sum: (number | null)[]; snowfall_sum: number[]; sunshine_duration: number[]; daylight_duration: number[] };
/** Sources.sky */
const skyOf = (code: number) => (code >= 95 ? "storm" : (code >= 71 && code <= 77) || code === 85 || code === 86 ? "snow" : (code >= 51 && code <= 67) || (code >= 80 && code <= 82) ? "rain" : code === 45 || code === 48 ? "fog" : code === 2 || code === 3 ? "cloud" : "clear");
const NEXT: Record<string, string> = { storm: "storms" };
const BASE: Record<string, Pick<Reading, "mood" | "pose" | "say" | "headline">> = {
  storm: { headline: "Stormy", pose: "storm", mood: "poorly", say: "There's a storm. Hold my paw." },
  snow: { headline: "Snowing", pose: "snow", mood: "thrilled", say: "SNOW! Put your boots on!" },
  rain: { headline: "Raining", pose: "rain", mood: "happy", say: "It's raining! I found a leaf AND a puddle!" },
  fog: { headline: "Foggy", pose: "fog", mood: "calm", say: "I can't see my own feet." },
  cloud: { headline: "Cloudy", pose: "toast", mood: "calm", say: "I found a cloud shaped like toast." },
  clear: { headline: "Clear", pose: "sun", mood: "happy", say: "What a sky! Everybody out!" },
};

export async function liveReading(config: Config, look: Look): Promise<Reading> {
  const at = spotOf(config)!, out: Reading = { mood: "calm", pose: "", subject: config.label ?? "", headline: "", detail: "", say: "", sky: "", spell: "", series: [], at: Date.now(), problem: "" };
  try {
    const w = (await look(`${FORECAST}latitude=${at.lat}&longitude=${at.lng}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,precipitation_sum,snowfall_sum,sunshine_duration,daylight_duration&past_days=${PAST}&forecast_days=7&timezone=auto`)) as { utc_offset_seconds: number; current: { temperature_2m: number; weather_code: number }; daily: Daily };
    const d = w.daily, today = Math.max(0, d.weather_code.length - 7), temp = Math.round(w.current.temperature_2m) || 0, sky = skyOf(w.current.weather_code), part = partAt(clock(), at), dark = part === "evening" || part === "night";
    Object.assign(out, BASE[sky], { sky, ahead: w.utc_offset_seconds, headline: `${BASE[sky].headline}, ${temp}°C`, series: d.temperature_2m_max.slice(today), detail: `Tomorrow: ${NEXT[skyOf(d.weather_code[today + 1])] ?? skyOf(d.weather_code[today + 1])}, ${Math.round(d.temperature_2m_max[today + 1])}°C` });
    if (sky === "clear" && dark) out.pose = "evening";
    if (temp <= 0 && sky !== "snow") Object.assign(out, { mood: "calm", pose: "cold", say: "It's freezing. Can I live in your sleeve?" });
    else if (temp >= 30) Object.assign(out, { mood: "calm", pose: "hot", say: "Too hot. I am mostly soup." });
    else if (!dark || sky !== "clear") remember(out, spellOf(d, today, sky));
    return out;
  } catch {
    return { ...out, headline: "Couldn't check just now", problem: "Couldn't check just now", say: "I can't see it from here. I'll keep trying." };
  }
}
/** Sources.remember */
function remember(r: Reading, [kind, days]: [Spell, number]) {
  r.spell = kind;
  const wet = r.sky === "rain", snow = r.sky === "snow";
  if (kind === "long") Object.assign(r, { mood: "calm", say: wet ? `Rain, day ${days}. Even my ears are wrinkly.` : snow ? `Snow, day ${days}. My boots need boots.` : `Sun, day ${days}. I am mostly toast.` });
  else if (kind === "rainbow") Object.assign(r, { mood: "thrilled", say: `SUN! After ${days} days of rain! EVERYBODY OUT!` });
  else if (kind === "over") Object.assign(r, { mood: "thrilled", say: wet ? "RAIN! At last! The flowers are cheering!" : "Is that... the SUN? I'd forgotten its face!" });
  else if (kind === "first") Object.assign(r, { mood: "thrilled", say: "The first snow! It's here! Boots! BOOTS!" });
}
/** Spell.of */
export function spellOf(d: Daily, today: number, sky: string): [Spell, number] {
  const now = { rain: "r", snow: "s", clear: "c" }[sky], none: [Spell, number] = ["", 0];
  const day = (i: number) => (i < 0 || d.precipitation_sum[i] == null ? "?" : d.snowfall_sum[i] >= 1 ? "s" : d.precipitation_sum[i]! >= 2 ? "r" : d.sunshine_duration[i] >= 0.55 * d.daylight_duration[i] ? "c" : "o");
  if (!now || today < 14 || day(today) === "?") return none;
  let past = ""; // yesterday first
  for (let i = today - 1; i >= 0 && day(i) !== "?"; i--) past += day(i);
  if (past.length < 14) return none;
  const count = (k: string) => past.split(k).length - 1, run = (k: string, from: number) => { let n = 0; while (past[from + n] === k) n++; return n; };
  const tiring = (k: string) => { const share = count(k) / past.length; return share >= 1 ? Infinity : Math.max(ENOUGH, 2.5 / (1 - share)); };
  const since = (k: string) => (past.includes(k) ? past.indexOf(k) : past.length);
  const same = run(now, 0);
  if (same > 0) return same + 1 >= tiring(now) ? ["long", same + 1] : none;
  if (now === "s") return past.includes("s") ? none : ["first", 0];
  const all = day(today), gap = past[0] === "o" ? 1 : 0;
  if (now === "c") {
    if (all !== "c" && all !== "o") return none;
    const wet = run("r", gap), dull = since("c");
    if (wet >= tiring("r")) return ["rainbow", wet];
    return dull >= Math.min(20, Math.max(ENOUGH, 2.5 * past.length / (1 + count("c")))) ? ["over", dull] : none;
  }
  const dry = since("r");
  return run("c", gap) >= tiring("c") || dry >= Math.min(20, Math.max(10, (2.5 * past.length) / (1 + count("r")))) ? ["over", dry] : none;
}

/** So the chat agrees with what is on the screen: the weather chosen beside the phone lasts from now until midnight, and jumping ahead in time moves "now" along the forecast. On a real phone neither happens. */
export function asPretended(f: Forecast): Forecast {
  const now = clock().getTime(), sky = SKIES[desk.sky], h = f.hourly;
  if (!desk.on || (!sky && now - Date.now() < 3_600_000)) return f;
  const iso = new Date(now + f.utc_offset_seconds * 1000).toISOString(), at = h.time.indexOf(`${iso.slice(0, 13)}:00`);
  if (at < 0) return f;
  const hourly = { ...h }, end = (Math.floor(at / 24) + 1) * 24, temp = Number(sky?.headline?.match(/(-?\d+)°/)?.[1]), wet = sky?.sky === "rain" || sky?.sky === "snow";
  if (sky) {
    const put = (k: Exclude<keyof typeof h, "time">, v: number) => { hourly[k] = h[k].map((old, i) => (i >= at && i < end ? v : old)); };
    put("weather_code", sky.sky === "rain" ? 63 : sky.sky === "snow" ? 73 : 0);
    put("temperature_2m", temp);
    put("apparent_temperature", temp);
    put("precipitation", wet ? 0.8 : 0);
    put("precipitation_probability", wet ? 95 : 0);
    put("snowfall", sky.sky === "snow" ? 0.6 : 0);
    put("cloud_cover", wet ? 95 : 5);
  }
  const is = (k: Exclude<keyof typeof h, "time">) => hourly[k][at];
  return { ...f, hourly, current: { temperature_2m: is("temperature_2m"), apparent_temperature: is("apparent_temperature"), precipitation: is("precipitation"), snowfall: is("snowfall"), weather_code: is("weather_code"), cloud_cover: is("cloud_cover"), wind_speed_10m: is("wind_speed_10m"), wind_gusts_10m: is("wind_gusts_10m"), wind_direction_10m: is("wind_direction_10m"), relative_humidity_2m: is("relative_humidity_2m") } };
}
