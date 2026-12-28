/** A mood that comes from what really happened, so it carries over from the battle, the race, the sky and the days between
 *  to the chat. How each one shows it is its own (`low` in world/voices.ts). */
import type { WeatherKind } from "../lib/weather";

const pick = <T,>(list: T[], seed: number) => list[Math.abs(seed) % list.length];
const hash = (n: number) => { let x = n * 2654435761; x ^= x >>> 15; return Math.abs(x | 0); };

type MoodInput = {
  tokenId: number; energy: number; lostLast?: string | null; wonLast?: string | null;
  /** Its last race, if that was in the last two days. */ race?: { place: number; course: string } | null;
  /** Since it last talked with its friend. Null if they never have. */ daysAway: number | null;
  /** Someone who came to live with you in the last two days, if it minds. */ jealousOf?: string | null;
  /** Who beat it, by name. */ beatenBy?: string | null;
  /** The sky over the place it is linked to. */ sky?: WeatherKind | null;
};
const RAIN: [string, string] = ["damp and dramatic about it", "it's raining at your place and it got in your ears"], SNOW: [string, string] = ["wildly excited", "it's snowing at your place"], STORM: [string, string] = ["jumpy", "there's a storm over your place, and you're under something"];
const SKIES: Partial<Record<WeatherKind, [mood: string, why: string]>> = {
  drizzle: RAIN, rain: RAIN, downpour: RAIN, hail: STORM, storm: STORM, snow: SNOW, "heavy-snow": SNOW,
  fog: ["mysterious", "there's fog at your place and you can hardly see your own feet"],
  wind: ["ruffled", "the wind at your place has been at you all day"],
  hot: ["melted and slow", "it's far too hot at your place"],
};
/** A mood and the reason for it. `low`: it isn't at its best, and shows it in its own way. */
export function moodFor({ tokenId, energy, lostLast, wonLast, race, daysAway, sky, jealousOf, beatenBy }: MoodInput): { mood: string; why: string; low: boolean } {
  if (lostLast) return { mood: "stung", why: `you lost a battle to ${lostLast}${beatenBy ? `, mostly thanks to ${beatenBy}` : ""}, and you've been going over it`, low: true };
  if (race && race.place >= 4) return { mood: "sore about it", why: `you came ${race.place === 5 ? "last" : "fourth"} on ${race.course}${beatenBy ? `, just behind ${beatenBy}` : ""}, and you have several excuses`, low: true };
  if (energy <= 1) return { mood: "worn out and short", why: "you've been battling and could eat", low: true };
  if (wonLast) return { mood: "unbearably proud", why: `you just beat ${wonLast} together`, low: false };
  if (race?.place === 1) return { mood: "unbearably proud", why: `you won on ${race.course}`, low: false };
  if (jealousOf) return { mood: "jealous and pretending not to be", why: `${jealousOf} has just moved in. It's comic, it's never your friend's fault, and you'd never ask them to choose`, low: false };
  if (daysAway !== null && daysAway >= 3) return { mood: "huffy for about one sentence, then delighted", why: `it's been ${Math.round(daysAway)} days since you talked. You'd never make them feel bad about it: it's a comic huff, and then it's over`, low: false };
  const over = sky && SKIES[sky];
  if (over) return { mood: over[0], why: over[1], low: false };
  const [mood, why] = pick<[string, string]>([
    ["very pleased with itself", "you did something clever this morning, and nobody saw"],
    ["dreamy", "you had a peculiar dream last night"],
    ["silly", "everything seems slightly funny today"],
    ["suspicious", "something in the room has moved, and nobody will admit to it"],
    ["stubborn", "you've decided something, and you're not going to change your mind before supper"],
    ["restless", "you've been thinking up a new game to play"],
  ], hash(tokenId + Math.floor(Date.now() / 864e5)));
  return { mood, why, low: false };
}
