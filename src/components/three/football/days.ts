/** Every kind of day a football fan can be having, and what the ground is like on it. Nothing here comes from anywhere real: the
 *  readings do that. This only says what a kind of day looks and feels like. */
import type { DayPhase } from "../../../lib/daylight";
import { blend, type DayPart } from "../../../lib/dayparts";
import { FACTS, type Sport } from "./sports";
import { kitOf, type Look, teamCalled } from "./teams";

/** The names Sources.java gives. "match" is an ordinary day between games, "rest" is when there are none for weeks. */
export const FOOTBALL = ["matchday", "playing", "bigwin", "win", "draw", "loss", "bigloss", "match", "rest"] as const;
export type Football = (typeof FOOTBALL)[number];
export const isFootball = (s: string | undefined): s is Football => (FOOTBALL as readonly string[]).includes(s ?? "");

/** What Sources.java knows about the game: the one being played or just played, or the next one. */
export type Game = {
  kind: Football;
  /** The team's name, and who they are playing. */ us: string; foe: string; home: boolean;
  /** Goals: ours, theirs. While it is on too, when somebody tells us. */ score: [number, number] | null; /** How far in it is, in minutes. */ minute?: number;
  /** The game on the board: when it starts, in milliseconds. 0 when only the day is known, or nothing is. */ kick: number;
  /** The next one after that, the same way, and the nights until it (-1: none known). */ next: number; sleeps: number;
  /** The last few results, oldest first, from W, D and L. */ form: string;
  /** What to paint things in: the home shirt, what goes with it, and a third. */ colours: Colours;
  /** Football, when it doesn't say. */ sport?: Sport; /** How the shirt is made up. */ look?: Look;
};
export type Colours = readonly string[];
export const COLOURS: Colours = ["#e5395c", "#ffffff", "#33283f"];
/** The game in its team's real colours. Sources only knows what TheSportsDB says, which is often the badge's. */
export function dressed(g: Game): Game {
  const sport = g.sport ?? "soccer", kit = kitOf(g.us, teamCalled(g.us, sport) ? sport : null, g.colours);
  return { ...g, sport, colours: kit.colours, look: kit.look };
}
export const NO_GAME: Game = { kind: "rest", us: "", foe: "", home: true, score: null, kick: 0, next: 0, sleeps: -1, form: "", colours: COLOURS };

export type Ground = {
  /** Multiplied over the painted place. */ shade: Record<DayPhase, string>;
  /** How full the terrace is, how many have their paws up, and whether the rest are glum. */ full: number; up: number; glum: boolean;
  /** How high they bounce, and how fast. */ bounce: number; beat: number;
  /** Flags in the crowd. */ flags: number;
  /** 0 a breeze, 1 a gale. */ gust: number;
  /** Are the floodlights on, even by day? */ lights: boolean;
  /** Light on the Finiboo itself. */ glow: [colour: string, power: number];
};
const FAIR = { day: "#ffffff", dusk: "#ffffff", night: "#ffffff" };
export const GROUNDS: Record<Football, Ground> = {
  matchday: { shade: { day: "#fffaf0", dusk: "#fff4ea", night: "#f2f0ff" }, full: 0.8, up: 0.2, glum: false, bounce: 0.05, beat: 0.8, flags: 6, gust: 0.12, lights: false, glow: ["#fff0c4", 0.5] },
  playing: { shade: FAIR, full: 1, up: 0.35, glum: false, bounce: 0.09, beat: 1.1, flags: 7, gust: 0.14, lights: true, glow: ["#f4f7ff", 0.8] },
  bigwin: { shade: { day: "#fff4d2", dusk: "#fff0dc", night: "#e6e0ff" }, full: 1, up: 0.95, glum: false, bounce: 0.24, beat: 1.7, flags: 10, gust: 0.1, lights: true, glow: ["#ffd27a", 0.9] },
  win: { shade: { day: "#fffaf0", dusk: "#fff4ea", night: "#f2f0ff" }, full: 0.95, up: 0.6, glum: false, bounce: 0.14, beat: 1.35, flags: 7, gust: 0.08, lights: true, glow: ["#fff0c4", 0.7] },
  draw: { shade: { day: "#f0f2f4", dusk: "#f2eaf4", night: "#eceeff" }, full: 0.6, up: 0, glum: false, bounce: 0.02, beat: 0.45, flags: 2, gust: 0.12, lights: true, glow: ["#eef4ff", 0.3] },
  loss: { shade: { day: "#d9deeb", dusk: "#dacfe3", night: "#c9d0ec" }, full: 0.4, up: 0, glum: true, bounce: 0.012, beat: 0.3, flags: 1, gust: 0.2, lights: true, glow: ["#ffe2b8", 0.45] },
  bigloss: { shade: { day: "#bcc5de", dusk: "#c0afd4", night: "#aab6dc" }, full: 0.2, up: 0, glum: true, bounce: 0.01, beat: 0.25, flags: 0, gust: 0.34, lights: true, glow: ["#ffd9a8", 0.7] },
  match: { shade: FAIR, full: 0.1, up: 0, glum: false, bounce: 0.015, beat: 0.35, flags: 0, gust: 0, lights: false, glow: ["#fff0c4", 0.4] },
  rest: { shade: { day: "#fbf8ee", dusk: "#f4e8ee", night: "#e8eaff" }, full: 0, up: 0, glum: false, bounce: 0, beat: 0.3, flags: 0, gust: 0, lights: false, glow: ["#fff0c4", 0.3] },
};
export const groundShade = (k: Football, phase: DayPart) => { const s = GROUNDS[k].shade; return blend({ day: { c: s.day }, dusk: { c: s.dusk }, night: { c: s.night } }, phase).c; };
/** Things standing in it are lit by its hour, and by the floodlights once they are on. */
const LIT: Record<DayPhase, { c: string }> = { day: { c: "#ffffff" }, dusk: { c: "#ffdcd2" }, night: { c: "#8c9de0" } }, FLOODLIT: Record<DayPhase, { c: string }> = { day: { c: "#ffffff" }, dusk: { c: "#fff0e6" }, night: { c: "#c8d2fa" } };
export function litBy(k: Football, phase: DayPart): string {
  const a = blend(GROUNDS[k].lights ? FLOODLIT : LIT, phase).c, b = groundShade(k, phase), at = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  return "#" + [0, 1, 2].map((i) => Math.round((at(a, i) * at(b, i)) / 255).toString(16).padStart(2, "0")).join("");
}

/** Did something just happen? 1 a cheer, -1 a groan. A goal always is. A basket only is when it changes who is ahead, or gets a team a long way clear. */
export function swing(was: Game | null, is: Game): -1 | 0 | 1 {
  if (!was?.score || !is.score || was.kind !== "playing" || is.kind !== "playing" || was.us !== is.us || was.foe !== is.foe) return 0;
  const ours = is.score[0] - was.score[0], theirs = is.score[1] - was.score[1], by = Math.sign(ours - theirs) as -1 | 0 | 1;
  if (is.sport !== "basketball") return ours + theirs > 0 ? by : 0; // one taken back is nobody's cheer
  const before = was.score[0] - was.score[1], after = is.score[0] - is.score[1], big = FACTS.basketball.big;
  return (by > 0 && ((before <= 0 && after > 0) || (before < big && after >= big))) || (by < 0 && ((before >= 0 && after < 0) || (before > -big && after <= -big))) ? by : 0;
}

/** It is on, and they are losing. */
export const behind = (g: Pick<Game, "kind" | "score">) => g.kind === "playing" && !!g.score && g.score[0] < g.score[1];

/** The plate along the top of the scoreboard. Times are on this phone's clock. */
export function notice(g: Game): string {
  const over = FACTS[g.sport ?? "soccer"].over;
  const time = (t: number) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (g.kind === "matchday") return g.kick ? `TODAY ${time(g.kick)}` : "TODAY";
  if (g.kind === "playing") return g.minute ? `PLAYING NOW ${g.minute}'` : "PLAYING NOW";
  if (g.kind === "rest") return g.sleeps > 0 ? `${g.sleeps} SLEEPS TO GO` : "SEE YOU SOON";
  if (g.kind === "match") return !g.score && g.foe && g.kick && g.kick < g.next ? over : g.sleeps > 1 ? `${g.sleeps} SLEEPS TO GO` : g.sleeps === 1 ? "TOMORROW!" : over;
  return over;
}
/** Black or white, whichever can be read on it. */
export function inkOn(c: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  return r * 0.3 + g * 0.59 + b * 0.11 > 150 ? "#33283f" : "#ffffff";
}
