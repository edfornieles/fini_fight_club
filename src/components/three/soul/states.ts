/** Everything else a Finiboo can be linked to, and the kind of day each thing it can be going through is.
 *  Your steps, your sleep and your screen only ever say how today is next to your own ordinary days: no numbers, nothing about bodies or food,
 *  and nothing told off. A low day means company. */
import type { DayPhase } from "../../../lib/daylight";
import { blend, type DayPart } from "../../../lib/dayparts";

export const SOULS = [
  /* how far you walked */ "manysteps", "steps", "fewsteps", /* a workout, and after it: setting off, just back from a hard one, getting its breath, weights, yoga and stretching, and the day after */ "setoff", "ranhard", "cooldown", "lifted", "limbered", "soreday", /* how you slept */ "sleptwell", "shortnight", /* your phone: a long break from it, a usual day, a lot of it */ "putdown", "screens", "scrolling",
  "moonfull", "moonnew", "moonhalf", "moongrowing", "moonshrinking", "lightsstorm", "lightslively", "lightssoft", "lightsquiet",
  "seahuge", "seabig", "seafair", "seaflat", /* earthquakes. "grave" is one that has hurt people. */ "groundrestless", "groundstill", "groundusual", "grave",
  "stationday", "stationnight", "loveroaring", "lovesteady", "lovehushed", "waitfar", "waitsoon", "waittoday", "waitover", "battlewinning", "battlelosing", "battleeven",
] as const;
export type Soul = (typeof SOULS)[number];
export const isSoul = (s: string | undefined): s is Soul => (SOULS as readonly string[]).includes(s ?? "");

/** What is there with it. */
export type Setting = "trail" | "nook" | "drowsy" | "awake" | "flowers" | "glass" | "plain" | "moon" | "lights" | "wind" | "ground" | "station" | "calendar" | "gym" | "mat";
export type State = {
  setting: Setting;
  /** Multiplied over the painted place. */ shade?: Record<DayPhase, string>;
  /** 0 a breeze, 1 a gale. */ gust?: number;
  /** How far round the moon the sun has gone: 0 is full, half a turn is new. Above 0 it is growing. */ moon?: number;
  /** How bright the lights are, and how fast they move. */ lights?: number;
  /** Nothing playful: no visitors dancing about, no sparkles. */ hush?: true;
};
const SOFT = { day: "#e9e6f4", dusk: "#ecdcea", night: "#dfe4fb" }, GOLD = { day: "#fff6da", dusk: "#fff0dc", night: "#eae4ff" }, STILL = { day: "#cfd5e4", dusk: "#cfc4dc", night: "#bcc6e6" };
export const STATES: Record<Soul, State> = {
  manysteps: { setting: "trail", shade: GOLD }, steps: { setting: "trail" }, fewsteps: { setting: "nook", shade: SOFT },
  setoff: { setting: "trail" }, ranhard: { setting: "trail", shade: GOLD }, cooldown: { setting: "plain", shade: SOFT }, lifted: { setting: "gym" }, limbered: { setting: "mat", shade: GOLD }, soreday: { setting: "mat", shade: SOFT },
  sleptwell: { setting: "awake", shade: GOLD }, shortnight: { setting: "drowsy", shade: SOFT },
  putdown: { setting: "flowers", shade: GOLD }, screens: { setting: "plain" }, scrolling: { setting: "glass" },
  moonfull: { setting: "moon", moon: 0 }, moonnew: { setting: "moon", moon: Math.PI }, moonhalf: { setting: "moon", moon: Math.PI / 2 }, moongrowing: { setting: "moon", moon: 2.05 }, moonshrinking: { setting: "moon", moon: -2.05 },
  lightsstorm: { setting: "lights", lights: 1.05 }, lightslively: { setting: "lights", lights: 0.85 }, lightssoft: { setting: "lights", lights: 0.5 }, lightsquiet: { setting: "lights", lights: 0.16 },
  seahuge: { setting: "wind", gust: 0.75, shade: STILL }, seabig: { setting: "wind", gust: 0.45 }, seafair: { setting: "wind", gust: 0.16 }, seaflat: { setting: "plain" },
  groundrestless: { setting: "ground" }, groundstill: { setting: "plain" }, groundusual: { setting: "plain" }, grave: { setting: "ground", shade: STILL, hush: true },
  stationday: { setting: "station" }, stationnight: { setting: "station" },
  loveroaring: { setting: "flowers", shade: GOLD }, lovesteady: { setting: "plain" }, lovehushed: { setting: "plain", shade: SOFT },
  waitfar: { setting: "calendar" }, waitsoon: { setting: "calendar" }, waittoday: { setting: "calendar", shade: GOLD }, waitover: { setting: "calendar", shade: SOFT },
  battlewinning: { setting: "trail", shade: GOLD }, battlelosing: { setting: "nook", shade: SOFT }, battleeven: { setting: "plain" },
};
/** The moon and the lights are only there to see in the dark. */
export const soulPhase = (s: Soul, phase: DayPart): DayPart => {
  const night = STATES[s].setting === "moon" || STATES[s].setting === "lights" || s === "stationnight";
  return night && phase !== "evening" ? "night" : phase;
};
export function soulShade(s: Soul, phase: DayPart): string | undefined {
  const c = STATES[s].shade;
  return c && blend({ day: { c: c.day }, dusk: { c: c.dusk }, night: { c: c.night } }, phase).c;
}
