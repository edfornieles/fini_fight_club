/** What the iPhone's widget shows, now and for the next few hours: FiniWidget.java, except that an iPhone wants it all in advance.
 *  It decides for itself when to wake the widget next, so bedtime, sunset and the daily adventure are planned before they happen. */
import { type DayPart, isDark } from "../../../../src/lib/dayparts";
import type { DayPhase } from "../../../../src/lib/daylight";
import { lightAt, PAINTING } from "../light";
import type { Config, Link, Reading } from "../native";
import { goTo, hourAt, townsOf } from "../places";
import { specialAt } from "../seasons";
import { clockTime, minuteOf, tripNow } from "../trips";
import type { Larder } from "./care";
import { airOf, type Light, lightOf, sceneOf } from "./paint";
import { type Net, read } from "./sources";

/** The part of the saved game the widget reads. See game.ts. */
export type State = { finis?: number[]; favourite?: number; called?: Record<string, string>; links?: Record<string, Link>; met?: number; unwrapped?: number; out?: string[]; still?: boolean; larder?: Larder };
export type Look = {
  /** 0 before the first pack. */ fini: number; name: string; title: string; headline: string; detail: string; say: string; warn: boolean;
  source: string; pose: string; /** The pose of its news alone, and the numbers behind it, for the scenery. */ news: string; series: number[]; scene: string; phase: DayPhase; light: Light; air: string; finds: string[]; hung: boolean;
  /** Hold everything still. */ still: boolean; /** The town it is in, and whether there is another to go to. */ town: string; travels: boolean; /** Whose numbers are on it, for the two that ask to be named wherever they are. */ credit: "" | "scores" | "coins";
};
export type Entry = { at: number; look: Look };

const NO_LINK: Link = { source: "daylight", config: {} };
/** Whoever was asked for, if they still live here. Otherwise the favourite. */
export const whoIs = (s: State, wanted: number) => (wanted && s.finis?.includes(wanted) ? wanted : s.favourite ?? 0);
/** What it is linked to, in the town this widget is looking at. */
export function linkOf(s: State, fini: number, town: string): Link {
  const link = s.links?.[fini] ?? NO_LINK, there = townsOf(link).find((t) => t.value === town);
  return there ? { source: "weather", config: goTo(link, there) } : link;
}
export function nextTown(link: Link): string {
  const all = townsOf(link);
  return all.length < 2 ? "" : all[(all.findIndex((t) => t.value === link.config.value) + 1) % all.length].value;
}

/** The same pose with that sport's own ball, for the ones that have a ball (props.ts). */
const withBall = (pose: string, r: Reading | null) => { const s = r?.game?.sport ?? "soccer"; return s !== "soccer" && /^(match|matchday|rest)$/.test(pose) ? pose + s : pose; };

export function lookAt(s: State, fini: number, town: string, r: Reading | null, now: Date): Look {
  const link = linkOf(s, fini, town), { source } = link, part: DayPart = lightAt(now, link, s.links ?? {}), phase = PAINTING[part], still = !!s.still;
  const place = { source, phase, finds: s.out ?? [], hung: specialAt(now) === "lights", still, town: source === "weather" ? link.config.value ?? "" : "", travels: !!nextTown(link), news: r?.pose ?? "", series: r?.series ?? [], credit: !r || r.problem ? "" : source === "coin" ? "coins" : r.game ? "scores" : "" } as const;
  if (!fini) return { ...place, fini: 0, name: "Finiboo", title: "Finiboo", headline: "Tap to open your pack", detail: "", say: "Is it time?", warn: false, pose: "", scene: "meadow", light: [1, 1, 1], air: isDark(part) ? "glow" : "", finds: [], news: "", series: [], credit: "" };
  const name = s.called?.[fini] ?? "Finiboo", minute = minuteOf(now), hour = hourAt(now, link, r), scene = sceneOf(source, r), warn = !!r?.warn;
  // Out on its daily adventure, about to go, or just back with something. Only the favourite goes. A warning comes before any adventure.
  const trip = fini === s.favourite ? tripNow(fini, minute, (s.finis?.length ?? 0) < 2 ? 0 : s.met ?? 0, s.unwrapped ?? 0) : null;
  const away = trip?.state === "away", packing = trip?.state === "packing", parcel = trip?.state === "back" && minute < trip.back + 180;
  const told = warn ? "" : away ? `Off exploring! Back about ${clockTime(trip.back)}.` : packing ? "I'm off on an adventure! Got my socks." : parcel ? "I'm home! I found something. Come and see!" : "";
  const night = (hour >= 23 || hour < 6) && !warn, own = !r ? "calm" : night && (r.mood !== "thrilled" || !!r.sky) ? "asleep" : r.pose || "calm";
  return {
    ...place, fini, name, warn, scene, light: lightOf(scene, phase), air: still ? "" : airOf(scene, phase),
    title: away ? `${name} is out` : r?.subject ? `${name} · ${r.subject}` : place.town ? `${name} · ${link.config.label ?? ""}` : name,
    headline: r?.headline ?? "Having a look", detail: r?.detail ?? "", say: told || (!r ? "Ooh. Let me look." : own === "asleep" ? "Zzz." : r.say),
    pose: warn ? own : away || packing ? "packed" : parcel ? "parcel" : withBall(own, r),
  };
}

const STEP = 5 * 60_000, AHEAD = 8 * 3_600_000, MOST = 7, EVERY = 30 * 60_000;
/** Things that need nothing from the internet can be told again for later. */
const LOCAL = /^(daylight|countdown)$/;
/** What to show from now on, and when to come and look again. */
export async function plan(s: State, fini: number, town: string, r: Reading | null, now: Date): Promise<{ entries: Entry[]; again: number }> {
  const link = linkOf(s, fini, town), entries: Entry[] = [], begins = Math.ceil((now.getTime() + 60_000) / STEP) * STEP;
  let was = "";
  for (let t = now.getTime(); t < now.getTime() + AHEAD && entries.length < MOST; t = t < begins ? begins : t + STEP) {
    const at = new Date(t), look = lookAt(s, fini, town, r && LOCAL.test(link.source) ? await read(nowhere, NO_PHONE, at, link.source, link.config as Config) : r, at), is = JSON.stringify(look);
    if (is !== was) entries.push({ at: t, look });
    was = is;
  }
  // The iPhone may come later than asked. It never comes sooner. A game starting is worth asking for by the minute.
  const kick = r?.game?.kick ?? 0, soon = [now.getTime() + EVERY, kick + 60_000].filter((t) => t > now.getTime() + STEP);
  return { entries, again: Math.min(...soon) };
}
const NO_PHONE = { battery: 100, charging: false };
const no = () => Promise.reject(new Error("nothing to fetch")), nowhere: Net = { get: no, sky: no, towns: () => [] };

/** What it does when it is touched, before it goes back to its day. */
export const REACT_MS = 2600;
export const reacting = (look: Look, pose: string, say: string): Look => ({ ...look, pose, say });
