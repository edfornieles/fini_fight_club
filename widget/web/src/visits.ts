/** Your other Finis drop in on the one you are with, in the app, now and then. Never on the widget: that is only ever your own. */
import { byId } from "./game";

export type Bond = 0 | 1 | 2 | 3;
export const FAMILY = 0, PALS = 1, RIVALS = 2, SHY = 3;

export function mix(a: number, b: number, c: number) {
  let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  return (h ^ (h >>> 15)) & 0x7fffffff;
}
/** Which half hour this is, by the clock on the wall. */
export const slot = (now: Date) => Math.floor((now.getTime() / 60_000 - now.getTimezoneOffset()) / 30);
/** Mostly it is just the two of you. Now and then, about one half hour in seven, somebody drops in. Nobody calls at night. */
export function guestOf(host: number, all: number[], now: Date): number {
  const hour = now.getHours(), s = slot(now);
  if (hour < 8 || hour >= 22 || all.length < 2 || mix(host, s, 1) % 7 !== 0) return 0;
  const from = mix(host, s, 2) % all.length;
  return all[from] !== host ? all[from] : all[(from + 1) % all.length];
}
export const bondOf = (a: number, b: number, same = byId.get(a)?.family === byId.get(b)?.family): Bond =>
  (same ? FAMILY : 1 + (mix(Math.min(a, b), Math.max(a, b), 3) % 3)) as Bond;
export const BOND = ["Family", "Best pals", "Rivals", "A bit shy"];

/** What they say to each other. "a" lives here and "b" is visiting. {a} and {b} are their names. */
type Said = ["a" | "b", string];
const CHATS: Record<Bond, Said[][]> = {
  0: [
    [["b", "I let myself in. Family rule."], ["a", "That's not a rule."], ["b", "It is now. I wrote it on the wall."]],
    [["b", "You've got my feet."], ["a", "They're MY feet."], ["b", "Same feet. Different owners."]],
    [["a", "Tell the spoon story, {b}!"], ["b", "So. There was a spoon."], ["a", "It gets me every time."]],
  ],
  1: [
    [["b", "I brought you a stick!"], ["a", "It's PERFECT."], ["b", "I know. I nearly kept it."]],
    [["a", "{b}! Do the dance!"], ["b", "The secret dance?"], ["a", "Everyone's seen it, {b}."]],
    [["b", "Shall we build a den?"], ["a", "We built one yesterday."], ["b", "Yes, but this one has a door."]],
  ],
  2: [
    [["b", "I'm taller than you."], ["a", "That's hat."], ["b", "Hat counts."]],
    [["a", "That's my spot, {b}."], ["b", "I don't see your name on it."], ["a", "You're standing on my name."]],
    [["b", "Bet I can stand still longest."], ["a", "You moved."], ["b", "That was blinking!"]],
  ],
  3: [
    [["a", "Come in, {b}! Don't hide."], ["b", "I'm not hiding. I'm a bush."], ["a", "Lovely bush."]],
    [["b", "...hello."], ["a", "{b} said hello!"], ["b", "Don't make it a thing."]],
    [["b", "I found a beetle."], ["a", "What's it called?"], ["b", "It hasn't said."]],
  ],
};
const RAIN: Said[] = [["b", "Budge up. Is there room under there?"], ["a", "If you breathe in."], ["b", "I've been breathing in since Tuesday."]];

export function chatter(bond: Bond, n: number, names: { a: string; b: string }, sky = ""): Said[] {
  const said = sky === "rain" && n % 2 === 0 ? RAIN : CHATS[bond][n % CHATS[bond].length];
  return said.map(([who, line]) => [who, line.replaceAll("{a}", names.a).replaceAll("{b}", names.b)]);
}
/** What the visitor says about things you do. */
export const ASIDES: Record<"fed" | "gotFed" | "poked" | "cheer" | "missed", Record<Bond, string>> = {
  fed: { 0: "Save me the crust!", 1: "Is it nice? It looks nice.", 2: "I didn't want it anyway.", 3: "That smells good." },
  gotFed: { 0: "You're my favourite one now.", 1: "I'll remember this forever!", 2: "Fine. That was very good.", 3: "For me? Really?" },
  poked: { 0: "Oi! I'm telling Mum.", 1: "Hee! Do it again!", 2: "Careful. This is my good side.", 3: "Eep." },
  cheer: { 0: "That's my cousin!", 1: "Go on, go ON!", 2: "I could do that.", 3: "Ooh." },
  missed: { 0: "We'll say it was windy.", 1: "Nearly! So nearly!", 2: "Ha! I mean, oh no.", 3: "It's all right." },
};
