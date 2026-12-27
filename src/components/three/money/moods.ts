/** Every way a price can be going, and the weather of the garden that goes with it. No numbers here come from anywhere real:
 *  the readings do that. This only says what a kind of day looks and feels like. */
import type { DayPhase } from "../../../lib/daylight";
import { blend, type DayPart } from "../../../lib/dayparts";

/** The names Sources.java gives: soaring, up, level, down, falling hard, up again after a bad run, all over the place, and closed for the day. */
export const MONEY = ["bigup", "up", "level", "down", "bigdown", "rebound", "swing", "shut"] as const;
export type Money = (typeof MONEY)[number];
export const isMoney = (s: string | undefined): s is Money => (MONEY as readonly string[]).includes(s ?? "");

export type Feel = {
  /** Multiplied over the painted place. */
  shade: Record<DayPhase, string>;
  /** 0 a breeze, 1 a gale. */ gust: number;
  /** How far every flower hangs its head, and how open it is. */ droop: number; open: number;
  /** Heaped cloud over the painted sky: high and low colours. */ cloud?: Record<DayPhase, [string, string]>;
  /** Light on the Finiboo itself. */ glow: [colour: string, power: number];
};
const FAIR = { day: "#ffffff", dusk: "#ffffff", night: "#ffffff" };
export const FEELS: Record<Money, Feel> = {
  bigup: { shade: { day: "#fff4d2", dusk: "#fff0dc", night: "#e6e0ff" }, gust: 0.04, droop: -0.12, open: 1.12, glow: ["#ffd27a", 1.5] },
  up: { shade: FAIR, gust: 0, droop: 0, open: 1, glow: ["#fff0c4", 0.6] },
  level: { shade: { day: "#f3f5f4", dusk: "#f4ecf4", night: "#f0f2ff" }, gust: 0, droop: 0.1, open: 0.8, glow: ["#eef4ff", 0.25] },
  down: { shade: { day: "#d5dbea", dusk: "#d8cbe0", night: "#c3cbea" }, gust: 0.16, droop: 0.55, open: 0.62, cloud: { day: ["#a9b9d6", "#e6ebf4"], dusk: ["#9c86b8", "#eec3c9"], night: ["#1f2d5e", "#52649f"] }, glow: ["#c9d8ff", 0.3] },
  bigdown: { shade: { day: "#a9b3d2", dusk: "#ab98c6", night: "#97a3cf" }, gust: 0.82, droop: 1.05, open: 0.4, cloud: { day: ["#62719c", "#b9c3da"], dusk: ["#6a5590", "#c497b0"], night: ["#141f47", "#3a4a80"] }, glow: ["#ffd9a8", 0.75] },
  rebound: { shade: { day: "#fffaf0", dusk: "#fff4ea", night: "#f2f0ff" }, gust: 0.06, droop: 0, open: 1.05, glow: ["#ffe2a4", 1] },
  swing: { shade: { day: "#ecf0ee", dusk: "#ecdeea", night: "#d5dcf6" }, gust: 0.4, droop: 0.2, open: 0.85, glow: ["#fff0d6", 0.35] },
  shut: { shade: { day: "#eee9f6", dusk: "#f0e2ee", night: "#e4e6ff" }, gust: 0, droop: 0.34, open: 0.3, glow: ["#ffd9a0", 0.6] },
};
export const moneyShade = (m: Money, phase: DayPart) => blend({ day: { c: FEELS[m].shade.day }, dusk: { c: FEELS[m].shade.dusk }, night: { c: FEELS[m].shade.night } }, phase).c;
/** Things standing in the garden are lit by its hour. */
const LIT: Record<DayPhase, { c: string }> = { day: { c: "#ffffff" }, dusk: { c: "#ffdcd2" }, night: { c: "#8c9de0" } };
export function litBy(m: Money, phase: DayPart): string {
  const a = blend(LIT, phase).c, b = moneyShade(m, phase), at = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  return "#" + [0, 1, 2].map((i) => Math.round((at(a, i) * at(b, i)) / 255).toString(16).padStart(2, "0")).join("");
}

/** The last week, a day to a plant. `tall` is 0 for the lowest price and 1 for the highest; `rose` is how that day went. */
export type Day = { tall: number; rose: boolean };
export function days(series: number[]): Day[] {
  const all = series.filter((x) => Number.isFinite(x)), v = all.slice(-7), lo = Math.min(...v), hi = Math.max(...v), before = all[all.length - 8] ?? v[0];
  // A week that hardly moved should look like one: without this, a tenth of a percent would fill the garden.
  const span = Math.max(hi - lo, Math.abs(hi) * 0.02, 1e-9), mid = (hi + lo) / 2;
  return v.map((x, i) => ({ tall: 0.5 + (x - mid) / span, rose: x >= (i ? v[i - 1] : before) }));
}
