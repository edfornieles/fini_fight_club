/** What the weather is called, and how long it has lasted there: the same sums as Sources.java and Spell.java. */
import type { Spell } from "./life";

export type Daily = { weather_code: number[]; temperature_2m_max: number[]; precipitation_sum: (number | null)[]; snowfall_sum: number[]; sunshine_duration: number[]; daylight_duration: number[] };
const ENOUGH = 5;
/** Sources.sky */
export const skyOf = (code: number) => (code >= 95 ? "storm" : (code >= 71 && code <= 77) || code === 85 || code === 86 ? "snow" : (code >= 51 && code <= 67) || (code >= 80 && code <= 82) ? "rain" : code === 45 || code === 48 ? "fog" : code === 2 || code === 3 ? "cloud" : "clear");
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
