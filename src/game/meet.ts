/** The first two minutes (/meet): small pure helpers, kept apart from the page so they can be tested. */
import type { FiniLiveMood } from "../lib/finiMood";
import type { WeatherKind } from "../lib/weather";
import { roster, type Fini } from "./run/roster";

const byId = new Map<number, Fini>(roster.map((f) => [f.tokenId, f]));

/** A first pack: five from the dealt hand, with every role in it so any favourite makes a playable team.
 *  You keep all five: one favourite, and the start of a collection. */
export const FIRST_PACK = 5;
/** Cocoa's model file comes out in pieces. Not someone's first impression, until it is repaired. */
export const BROKEN = 1020;
export function firstPack(hand: number[]): number[] {
  const known = hand.filter((id) => byId.has(id) && id !== BROKEN);
  const sure = (["tank", "striker", "healer"] as const).flatMap((r) => known.filter((id) => byId.get(id)!.role === r).slice(0, 1));
  return [...sure, ...known.filter((id) => !sure.includes(id))].slice(0, FIRST_PACK).sort((a, b) => known.indexOf(a) - known.indexOf(b));
}

/** The games need three Finis. Two friends come along from the same pack, one of each other role if possible. */
export function friendsFor(bud: number, hand: number[]): number[] {
  const others = hand.filter((id) => id !== bud && byId.has(id));
  const roles = new Set([byId.get(bud)?.role]);
  const out: number[] = [];
  for (const id of others) {
    const role = byId.get(id)!.role;
    if (out.length < 2 && !roles.has(role)) {
      roles.add(role);
      out.push(id);
    }
  }
  for (const id of others) if (out.length < 2 && !out.includes(id)) out.push(id);
  return out;
}

export type FirstReaction = { mood: FiniLiveMood; line: string; card: string };

function skyReaction(k: WeatherKind, place: string): { line: string; card: string } {
  switch (k) {
    case "clear": case "partly": return { line: `Sun's out in ${place}. So why are we inside?`, card: "It's sunny. I live outside now." };
    case "clear-night": return { line: `So many stars over ${place}. I've counted nine.`, card: "I'm counting stars. I'm up to nine." };
    case "drizzle": case "rain": return { line: `It's raining in ${place}. I have a leaf and a puddle. I'm set.`, card: "It's raining. I have a leaf and a puddle. Best day." };
    case "downpour": return { line: `It's pouring in ${place}. This is a two-puddle day.`, card: "It's pouring. I've got two puddles now." };
    case "snow": case "heavy-snow": return { line: `Snow in ${place}. Get your boots. Now.`, card: "It's snowing. I'm not coming in." };
    case "storm": case "hail": return { line: `There's a storm in ${place}. Stay close, for my sake.`, card: "There is a storm. I'm fine. Stay close anyway." };
    case "ice": case "frost": return { line: `It's freezing in ${place}. Can I live in your sleeve?`, card: "It's freezing. I live in a sleeve now." };
    case "wind": return { line: `It's so windy in ${place} I nearly took off.`, card: "It's so windy that I nearly flew." };
    case "hot": return { line: `Too hot in ${place}. I am mostly soup.`, card: "Too hot. I am mostly soup." };
    case "fog": return { line: `Foggy in ${place}. I can't see my own feet.`, card: "It's foggy. I've lost my own feet." };
    default: return { line: `Cloudy in ${place}. I'm watching one shaped like toast.`, card: "I found a cloud shaped like toast." };
  }
}

/** What a Fini says the moment it is linked. `card` goes on the shared picture, so it never names a place. */
export function firstReaction(sourceId: string, mood: FiniLiveMood, headline: string, subject: string | null, weather?: WeatherKind | null): FirstReaction {
  const it = subject ?? "that";
  if (sourceId === "sports") {
    if (/ beat /i.test(headline)) return { mood: "happy", line: `${it} won. I'm doing a lap of the kitchen.`, card: `${it} won. I haven't sat down since.` };
    if (/ lost to /i.test(headline)) return { mood: "sad", line: `${it} lost. I need a minute. And a snack.`, card: `${it} lost. Please send snacks.` };
    if (/ drew with /i.test(headline)) return { mood: "neutral", line: `A draw. I don't know what to do with my face.`, card: `${it} drew. I have no idea what to do with my face.` };
    return { mood: "neutral", line: `No recent games for ${it}. I'll keep my scarf on.`, card: `Waiting for ${it} to play. Scarf on.` };
  }
  if (sourceId === "game") {
    if (mood === "happy") return { mood, line: "We keep winning. I've started walking differently.", card: "We keep winning. I've started walking differently." };
    if (mood === "sad") return { mood, line: "We've had better weeks. I'm not naming names.", card: "We've had better weeks. We'll be back." };
    return { mood, line: "Our battles? Then we'd better have some.", card: "I have a plan. It's mostly running at them." };
  }
  if (sourceId === "weather") return { mood, ...skyReaction(weather ?? "grey", it) };
  if (mood === "sad") return { mood, line: "It's so late. Neither of us should be up.", card: "It's past my bedtime. Don't tell anyone." };
  if (mood === "neutral") return { mood, line: "Evening. My favourite bit.", card: "It's evening. My favourite bit." };
  return { mood, line: "You're up, I'm up. Let's do something.", card: "I'm awake and I have plans." };
}

/** The sources answer in words, not error codes, when a team or town can't be found or reached. */
export const linkFailed = (headline: string | null) => /^couldn't/i.test(headline ?? "");
