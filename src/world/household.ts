/** What a Finiboo feels about the others you own, above all one who has only just come. The same pair always feels the
 *  same, and it wears off: jealousy turns into saving someone a seat. No storage here: see state/householdStore.ts. */
import { roster } from "../game/run/roster";
import { pairs } from "./lives";

const DAY = 864e5;
export type Feeling = "jealous" | "fond";
const mix = (a: number, b: number) => { let x = Math.imul(a * 7919 + b, 2654435761); x ^= x >>> 15; x = Math.imul(x, 2246822519); return (x ^ (x >>> 13)) >>> 0; };
const known = (list: (typeof pairs)["FRIENDS"], a: number, b: number) => list.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
const clanOf = (id: number) => roster.find((f) => f.tokenId === id)?.clan;
export const cousins = (a: number, b: number) => a !== b && !!clanOf(a) && clanOf(a) === clanOf(b);

/** They were something to each other before they met here. */
export const pastWith = (a: number, b: number) => known(pairs.FRIENDS, a, b) || known(pairs.BICKERS, a, b) || cousins(a, b);
export function feelingFor(me: number, them: number): Feeling {
  if (known(pairs.FRIENDS, me, them) || cousins(me, them)) return "fond";
  if (known(pairs.BICKERS, me, them)) return "jealous";
  return mix(me, them) % 5 < 3 ? "jealous" : "fond";
}

/** How long someone counts as new. */
export const NEW_FOR = 10 * DAY;
const JEALOUS = [
  ["it has the seat you'd been warming up", "you've started saving it that seat, and you'd rather nobody noticed"],
  ["it was given a proper look when it came out of its pack, and you counted the seconds", "you've stopped counting, mostly because it asked how you were"],
  ["it's better than you at one small thing, and you're practising that in secret", "it has offered to teach you the small thing, and you said you'd think about it"],
  ["everyone laughed at its joke, and you'd told a joke that morning", "you told its joke to somebody and said who'd made it up, which cost you"],
] as const;
const FOND = [
  ["it laughed at something you said, in the right place", "you've already got a joke that nobody else follows"],
  ["it's as odd as you are, about something else", "you've been showing it round, and the tour has got very long"],
  ["it asked you a question, and then listened to the answer", "you keep saving up things to tell it"],
  ["it was nervous, and you know what that's like", "it isn't nervous any more, and you're taking the credit"],
] as const;

/** Said to "you", the Finiboo. `at`: when the other one came. */
export function newcomerWords(me: number, them: number, name: string, at: number, now: number): string {
  const feels = feelingFor(me, them), late = now - at > 3 * DAY, [early, later] = (feels === "jealous" ? JEALOUS : FOND)[mix(them, me) % 4];
  const kin = cousins(me, them) ? " It's from your own clan, so you call it your cousin." : "", d = Math.floor((now - at) / DAY), when = d < 1 ? "today" : d === 1 ? "yesterday" : `${d} days ago`;
  return feels === "jealous"
    ? `${name} came to live with you all ${when}.${kin} You were jealous: ${early}. ${late ? `It's wearing off: ${later}.` : "You say you're fine about it, and you're a terrible liar."}`
    : `${name} came to live with you all ${when}.${kin} You took to it at once: ${early}.${late ? ` By now ${later}.` : ""}`;
}
/** Someone it has lived with for longer. */
export function housemateWords(me: number, them: number, name: string): string {
  const [, later] = (feelingFor(me, them) === "jealous" ? JEALOUS : FOND)[mix(them, me) % 4];
  return `${name} lives with you all.${cousins(me, them) ? " It's from your own clan, so you call it your cousin." : ""} You get on: ${later}.`;
}
