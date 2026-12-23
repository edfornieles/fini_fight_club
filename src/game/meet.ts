/** The first two minutes (/meet): small pure helpers, kept apart from the page so they can be tested. */
import type { FiniLiveMood } from "../lib/finiMood";
import { roster, type Fini } from "./run/roster";

const byId = new Map<number, Fini>(roster.map((f) => [f.tokenId, f]));

/** A first pack: five from the dealt hand, with every role in it so any favourite makes a playable team.
 *  You keep all five: one favourite, and the start of a collection. */
export const FIRST_PACK = 5;
export function firstPack(hand: number[]): number[] {
  const known = hand.filter((id) => byId.has(id));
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

/** What a Fini says the moment it is linked. `card` goes on the shared picture, so it never names a place. */
export function firstReaction(sourceId: string, mood: FiniLiveMood, headline: string, subject: string | null): FirstReaction {
  const it = subject ?? "that";
  if (sourceId === "sports") {
    if (/ beat /i.test(headline)) return { mood: "happy", line: `${it} WON! I'm doing a lap of the kitchen!`, card: `${it} won. I haven't sat down since.` };
    if (/ lost to /i.test(headline)) return { mood: "sad", line: `${it} lost?! I need a minute. And a snack.`, card: `${it} lost. Please send snacks.` };
    if (/ drew with /i.test(headline)) return { mood: "neutral", line: `A draw. I don't know what to do with my face.`, card: `${it} drew. I have no idea what to do with my face.` };
    return { mood: "neutral", line: `No recent games for ${it}. I'll keep my scarf on.`, card: `Waiting for ${it} to play. Scarf on.` };
  }
  if (sourceId === "weather") {
    if (mood === "happy") return { mood, line: `Sunshine in ${it}! Everybody out!`, card: "It's sunny. I live outside now." };
    if (mood === "sad") return { mood, line: `Grim in ${it}. I'm under a blanket if you need me.`, card: "The weather is awful. I'm being brave about it." };
    if (mood === "sick") return { mood, line: `There's a STORM in ${it}. Hold my paw.`, card: "There is a storm. I am holding someone's paw." };
    return { mood, line: `Cloudy in ${it}. I'm watching one shaped like toast.`, card: "I found a cloud shaped like toast." };
  }
  if (sourceId === "mars") {
    if (mood === "sick") return { mood, line: "Dust storm on Mars! Goggles!", card: "Dust storm on Mars. I've put my goggles on." };
    if (mood === "happy") return { mood, line: "It's a lovely day on Mars. A bit nippy.", card: "Lovely day on Mars. A bit nippy." };
    return { mood, line: "I'm listening to Mars. It's very quiet.", card: "I'm listening to Mars. It's very quiet." };
  }
  if (mood === "sad") return { mood, line: "It's so late. Are you sleepy too?", card: "It's past my bedtime. Don't tell anyone." };
  if (mood === "neutral") return { mood, line: "Evening. My favourite bit.", card: "It's evening. My favourite bit." };
  return { mood, line: "You're up! I'm up! Let's do something!", card: "I'm awake and I have plans." };
}

/** The sources answer in words, not error codes, when a team or town can't be found or reached. */
export const linkFailed = (headline: string | null) => /^couldn't/i.test(headline ?? "");
