/** Postcards: when something real and out of the ordinary happens to a Finiboo, it makes one, and you can send it to a friend.
 *
 *  Rare on purpose: one a week at most, and the same thing never twice in four weeks for the same Finiboo.
 *  Private on purpose: a player's town can be where a 14-year-old lives. It is off until they put it on, it is only ever written in the
 *  part of the link after the #, which no server is sent, and the picture is always the meadow, never their painted city. Only what
 *  happened in public is on a card: nothing from the chat or the diary, no steps, sleep or screen time, and not the day you're waiting for. */
import type { Life } from "../components/fini/life";
import { type Game, NO_GAME } from "../components/three/football/days";
import type { Sport } from "../components/three/football/sports";
import { kitOf, teamCalled } from "../components/three/football/teams";
import { hasLink } from "../game/visit";
import { DAY_PARTS, type DayPart } from "../lib/dayparts";
import { isRude } from "../lib/rude";
import type { WeatherKind } from "../lib/weather";
import type { LinkedMood } from "../hooks/useLinkedMood";

export const MOMENTS = ["soaked", "storm", "snow", "heat", "gale", "sun", "win", "loss", "moon", "lights"] as const;
export type Moment = (typeof MOMENTS)[number];
export type Match = { sport: Sport; us: string; foe: string; score: [number, number] };
export type Postcard = {
  fini: number; moment: Moment; /** 2026-12-28 */ date: string; part: DayPart;
  /** Both from the hash, so only for whoever has the whole link. */ name?: string; place?: string; match?: Match;
};

/** The one card that isn't about something that happened: it asks a friend to help look after the Finiboo that wrote it. It can be sent
 *  any time and doesn't use up the week's card. It has no page of its own here: the link belongs to /together, and its private part is never
 *  given to the card. No town, no day, and not the name the player gave it. */
export type Invite = { fini: number; moment: "invite"; date: string; part: DayPart; name?: undefined; place?: undefined; match?: undefined; /** The friend has said yes, so it is ticked. */ yes?: boolean };
export const inviteOf = (fini: number, yes = false): Invite => ({ fini, moment: "invite", date: "2026-06-21", part: "golden", yes }); // always the same summer evening
export type Card = Postcard | Invite;

/** What the card says in big letters. A match has its score there instead. */
const TITLE: Record<Card["moment"], string> = { invite: "Look after me?", soaked: "Soaked", storm: "Thunder!", snow: "Snow!", heat: "Too hot", gale: "Blown away", sun: "Sun, at last", win: "We won", loss: "We lost", moon: "Full moon", lights: "Northern lights" };
export const titleOf = (c: Card) => (c.match ? c.match.score.join("–") : TITLE[c.moment]);
/** Under it: whose match, or where, if the player wants that known. */
export const underOf = (c: Card) => (c.moment === "invite" ? "It takes two of you" : c.match ? `${c.match.us} v ${c.match.foe}` : c.place ?? "");
export const canPlace = (m: Moment) => m === "soaked" || m === "storm" || m === "snow" || m === "heat" || m === "gale" || m === "sun";
export const dateOf = (c: Card) => new Date(`${c.date}T12:00:00`);

/** The place it was in, for the same scene as on its own page. */
export function lifeIn(c: Card): Life {
  const sky = (s: string, mood: Life["mood"]): Life => ({ mood, source: "weather", sky: s, sleep: "" });
  switch (c.moment) {
    case "invite": return { ...sky("clear", "happy"), pose: "fewsteps" }; // in its blanket, patting the empty cushion next to it
    case "soaked": return sky("rain", "calm");
    case "storm": return sky("storm", "sad");
    case "snow": return sky("snow", "happy");
    case "heat": return sky("hot", "calm");
    case "gale": return sky("wind", "calm");
    case "sun": return sky("clear", "happy");
    case "win": case "loss": {
      const kind = c.moment === "win" ? "bigwin" as const : "bigloss" as const, m = c.match;
      const game: Game = { ...NO_GAME, kind, ...(m && { us: m.us, foe: m.foe, score: m.score, sport: m.sport, colours: kitOf(m.us, m.sport).colours }) };
      return { mood: c.moment === "win" ? "happy" : "sad", source: "football", sky: "", pose: kind, game, sleep: "" };
    }
    case "moon": return { ...sky("clear", "happy"), pose: "moonfull" };
    case "lights": return { ...sky("clear", "happy"), pose: "lightsstorm" };
  }
}

// ---- earning one
const WET: WeatherKind[] = ["drizzle", "rain", "downpour"], BRIGHT: WeatherKind[] = ["clear", "partly", "hot"];
/** A gust this strong, or heat like this, hurts people. Nobody is asked to make a postcard of it. */
const DANGEROUS_GUST = 90, DANGEROUS_HEAT = 38;
type News = Pick<LinkedMood, "sourceId" | "weather" | "tempC" | "game" | "reading">;

/** What out-of-the-ordinary thing is happening to it right now, if anything. */
export function happening({ sourceId, weather, tempC, game, reading }: News): Moment | null {
  if (sourceId === "weather" && weather) {
    if ((reading?.gust ?? 0) >= DANGEROUS_GUST || (tempC ?? 0) >= DANGEROUS_HEAT) return null;
    const before = (reading?.diary ?? []).slice(1, 4).map((d) => d.weather), wetDays = before.length === 3 && before.every((k) => k && WET.includes(k));
    if (weather === "downpour" || (weather === "rain" && wetDays)) return "soaked";
    if (weather === "storm" || weather === "hail") return "storm";
    if (weather === "snow" || weather === "heavy-snow") return "snow";
    if (weather === "wind") return "gale";
    if (wetDays && BRIGHT.includes(weather)) return "sun";
    return weather === "hot" ? "heat" : null;
  }
  if (sourceId === "sports") return game?.kind === "bigwin" ? "win" : game?.kind === "bigloss" ? "loss" : null;
  if (sourceId === "moon") return reading?.kind === "full" ? "moon" : null;
  if (sourceId === "lights") return reading?.kind === "storm" ? "lights" : null;
  return null;
}

const DAY = 864e5, APART = 7, AGAIN = 28;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
/** `made`: every card so far, from any of your Finiboos. */
export const mayMake = (made: readonly Postcard[], fini: number, moment: Moment, date: string) =>
  made.every((c) => daysBetween(c.date, date) >= (c.fini === fini && c.moment === moment ? AGAIN : APART));

export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The score, when it is one we'd put our name to: both teams known to us, so a link can't put other words on a card. */
export function matchOf(game: Game | null): Match | undefined {
  if (!game?.score) return undefined;
  const sport = game.sport ?? "soccer", us = teamCalled(game.us, sport), foe = teamCalled(game.foe, sport);
  return us && foe && us !== foe ? { sport, us: us.name, foe: foe.name, score: game.score } : undefined;
}

// ---- the link
const NAME_MAX = 24, PLACE_MAX = 32;
/** One short line of plain words, or nothing. Anybody can write a link. */
const words = (v: unknown, max: number) => {
  if (typeof v !== "string") return undefined;
  const s = Array.from(v.replace(/[\p{Cc}\p{Cf}]+/gu, " ").replace(/\s+/g, " ").trim()).slice(0, max).join("");
  return s && !hasLink(s) && !isRude(s) ? s : undefined;
};
export const goodPlace = (s: string | null | undefined) => (s && s !== "your area" ? words(s, PLACE_MAX) : undefined);

/** /postcard/1207-soaked-20261228-day, which is all a server sees, and the rest after the #. */
export function postcardPath(c: Postcard): string {
  const { name, place, match } = c, rest = { ...(name && { n: name }), ...(place && canPlace(c.moment) && { p: place }), ...(match && { m: [match.sport, match.us, match.foe, ...match.score] }) };
  return `/postcard/${c.fini}-${c.moment}-${c.date.replace(/-/g, "")}-${c.part}${Object.keys(rest).length ? "#" + encodeURIComponent(JSON.stringify(rest)) : ""}`;
}
const one = <T extends string>(list: readonly T[], s: string) => list.find((x) => x === s);

export function readPostcard(code: string, hash: string): Postcard | null {
  const m = code.match(/^(\d{1,5})-([a-z]+)-(\d{4})(\d\d)(\d\d)-([a-z]+)$/), moment = m && one(MOMENTS, m[2]), part = m && one(DAY_PARTS, m[6]);
  if (!m || !moment || !part) return null;
  const date = `${m[3]}-${m[4]}-${m[5]}`, at = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(at.getTime()) || at.toISOString().slice(0, 10) !== date) return null;
  const card: Postcard = { fini: Number(m[1]), moment, date, part };
  try {
    const rest: unknown = JSON.parse(decodeURIComponent(hash.replace(/^#/, "")));
    if (!rest || typeof rest !== "object") return card;
    const { n, p, m: game } = rest as { n?: unknown; p?: unknown; m?: unknown };
    card.name = words(n, NAME_MAX);
    if (canPlace(moment)) card.place = words(p, PLACE_MAX);
    if ((moment === "win" || moment === "loss") && Array.isArray(game)) {
      const [sport, us, foe, a, b] = game, score = [a, b].every((x) => Number.isInteger(x) && x >= 0 && x < 300);
      const match = score && [sport, us, foe].every((x) => typeof x === "string") ? matchOf({ ...NO_GAME, sport, us, foe, score: [a, b] }) : undefined;
      if (match && (moment === "win" ? a > b : a < b)) card.match = match;
    }
  } catch { /* a card with no more on it, or a muddled one */ }
  return card;
}
