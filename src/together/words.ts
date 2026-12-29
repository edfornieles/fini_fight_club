/** What a shared Finiboo says. It gives its friends names of its own, passes messages on badly, and tells whoever wasn't
 *  there what happened, from its own side. It never mentions how long anyone has been away. */
import { type Calm, type Deed, isCalm, isWind, type Level, type Pal, type Said, type Wind, now } from "./pal";

export const NICKS = ["Captain", "Noodles", "Your Majesty", "Biscuit Hands", "Professor", "Legs", "Boss", "The Quiet One"] as const;
export const nickOf = (pal: Pal, seat: number) => NICKS[pal.friends.find((f) => f.seat === seat)?.nick ?? 0] ?? NICKS[0];

export const WIND_WORDS: Record<Wind, string> = { treat: "Give it a treat", fizzy: "Fizzy pop", race: "Race it round", poke: "Poke it", late: "One more story" };
export const CALM_WORDS: Record<Calm, { does: string; knack: string }> = {
  hum: { does: "Hum to it", knack: "humming" }, cocoa: { does: "Make cocoa", knack: "cocoa" },
  breathe: { does: "Breathe with it", knack: "breathing slowly" }, brush: { does: "Brush its head", knack: "brushing" },
};

/** The only things that can be said through it. `t` is said by the Finiboo, and {n} is whoever sent it. */
export const LINES: { id: string; says: string; t: readonly string[] }[] = [
  { id: "hello", says: "Hello!", t: ["{n} says hello. I said it louder, in case.", "A hello from {n}. It's slightly squashed. I sat on it."] },
  { id: "luck", says: "Good luck today", t: ["{n} says good luck. I've added a trumpet. Imagine the trumpet.", "{n} wishes you luck. I checked it. It's the good kind."] },
  { id: "done", says: "Well done, you", t: ["{n} says well done. I'd like it known that I helped.", "{n} is proud of you. I'm proud too, but I was proud first."] },
  { id: "sorry", says: "Sorry about that", t: ["{n} says sorry. I've looked into it, and I think they mean it.", "One sorry, from {n}. I carried it with both paws."] },
  { id: "you", says: "This was your fault", t: ["{n} says this was your fault. I'm staying out of it. It was, though.", "{n} blames you. I'm only the messenger. I also blame you."] },
  { id: "me", says: "It was me", t: ["{n} has confessed. I've written it down and drawn a border round it.", "{n} says it was them. I knew. I was there. It was me it happened to."] },
  { id: "funny", says: "That was so funny", t: ["{n} is still laughing. I don't see what's funny. I fell in a bush.", "{n} says that was very funny. I've asked for it in writing."] },
  { id: "hug", says: "Have a hug", t: ["{n} sent a hug. I tried it on. It's warm.", "I've got a hug here from {n}. It's a bit big for me. You have it."] },
  { id: "brave", says: "You can do it", t: ["{n} says you can do it. They didn't say what. I'm sure you know.", "{n} believes in you. I've seen the paperwork."] },
  { id: "bored", says: "I'm bored", t: ["{n} is bored. I offered to juggle. They said no.", "Word from {n}: bored. I'm right here, but fine."] },
  { id: "night", says: "Night night", t: ["{n} says night night. I'm to say it softly. NIGHT NIGHT.", "Night night, from {n}. I've warmed it up for you."] },
  { id: "thanks", says: "Thank you", t: ["{n} says thank you. I kept one for myself. There were two.", "A thank you from {n}. Handle it carefully. It's the real sort."] },
];
export const lineOf = (id?: string) => LINES.find((l) => l.id === id);

/** The same words for the same deed on every phone. */
const pick = <T,>(from: readonly T[], id: string): T => from[[...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % from.length];
export const delivered = (pal: Pal, d: Deed) => pick(lineOf(d.extra)?.t ?? ["{n} said something. I've forgotten it. It was short."], d.id).replaceAll("{n}", nickOf(pal, d.seat));
const PROMISED = ["I'll tell them. I may improve it.", "Got it. I'll say it exactly like that, but better.", "Safe with me. Mostly."];

const NICE: Record<Wind, readonly string[]> = {
  treat: ["Good berry. No notes.", "Another one? Well. If you insist."], fizzy: ["It's gone up my nose. I can hear colours."],
  race: ["I won. There was nobody else in it, but I won."], poke: ["Hello. That was me you poked."], late: ["One more. Then sleep. Is there a dragon in it?"],
};
const TOO_MUCH: Record<Wind, readonly string[]> = {
  treat: ["That's a lot of berry. I'm mostly berry now.", "I said yes, but I was crying."], fizzy: ["My ears are fizzing. Is that allowed?", "I've had an idea. I've had NINE ideas."],
  race: ["Again? My legs have handed in a letter.", "I can't stop. Where are the brakes on me?"], poke: ["Stop it. Stop it. Do it again. STOP IT.", "I'm not a doorbell."],
  late: ["It's so late that it's early. Who AM I?", "One more story, and my eyes will fall off."],
};
const NO: readonly string[] = ["No. I live like this now.", "I'm not coming out. Fetch the other one.", "No more. I'm having a moment, and it's a big one."];
const SOOTHED: Record<Calm, readonly string[]> = {
  hum: ["I know this one. I'm not joining in. Mmm. Mm-mmm."], cocoa: ["Is that for me? It's got a hat of foam on."],
  breathe: ["In. And out. Oh, there I am."], brush: ["Left a bit. There. That's where the worry was."],
};
/** What it says to whoever has just done something. */
export function answer(pal: Pal, d: Deed, r: Said): string {
  if (d.what === "tell") return pick(PROMISED, d.id);
  if (isWind(d.what)) {
    if (!r.ok) return pick(NO, d.id);
    if (r.after === "meltdown") return "That's it. I'm a puddle with ears. I need somebody who isn't you.";
    return pick((r.after === "calm" ? NICE : TOO_MUCH)[d.what], d.id);
  }
  if (!r.ok) return "I'm perfectly calm. But carry on, it's nice.";
  if (r.stuck) { const other = pal.friends.find((f) => f.seat !== d.seat); return `That's a bit better. But it was you who did it, so I'm still cross. I want ${other ? nickOf(pal, other.seat) : "a biscuit"}.`; }
  return r.after === "calm" ? `${pick(SOOTHED[d.what], d.id)} All right. I'm me again.` : pick(SOOTHED[d.what], d.id);
}

const NUMBER = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const count = (n: number, one: string, many: string) => (n === 1 ? one : `${NUMBER[n] ?? "about a hundred"} ${many}`);
const TOLD: Record<Wind, (n: number) => string> = {
  treat: (n) => count(n, "a treat", "treats"), fizzy: (n) => count(n, "a fizzy pop", "fizzy pops"), race: (n) => count(n, "a race", "races"),
  poke: (n) => count(n, "a poke", "pokes"), late: (n) => (n === 1 ? "a story at bedtime" : `${NUMBER[n] ?? "endless"} stories at bedtime`),
};
const list = (all: string[]) => (all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}`);
const FEELS: Record<Level, string> = {
  calm: "I'm over it now. I only mention it.", wobbly: "I'm nearly all right. My left ear isn't.",
  frazzled: "I'm on my very last nerve, and it's a small one.", meltdown: "So I live down here now. Please do something.",
};
/** How it opens a complaint, so the picture knows to be indignant. */
export const SIT_DOWN = "Sit down.";
/** For someone who has just looked in: what the others did, as the Finiboo sees it, then any messages. Empty if nothing did. */
export function story(pal: Pal, seat: number, since: number, at = Date.now()): string[] {
  const state = now(pal, at), theirs = state.done.filter((d) => d.seat !== seat && d.at > since && d.ok), out: string[] = [];
  const wound = theirs.filter((d) => isWind(d.what)), worst = wound.filter((d) => d.after !== "calm");
  if (worst.length) {
    const who = worst[worst.length - 1].seat, did = wound.filter((d) => d.seat === who);
    const things = [...new Set(did.map((d) => d.what as Wind))].map((w) => TOLD[w](did.filter((d) => d.what === w).length));
    out.push(`${SIT_DOWN} You won't believe what ${nickOf(pal, who)} did. ${list(things).replace(/^./, (c) => c.toUpperCase())}. To ME. ${FEELS[state.level]}`);
  } else if (wound.length) out.push(`${nickOf(pal, wound[wound.length - 1].seat)} came round. We had ${TOLD[wound[wound.length - 1].what as Wind](1)}. It was lovely, and nothing caught fire.`);
  const saved = [...theirs].reverse().find((d) => isCalm(d.what) && d.before !== "calm" && d.after === "calm");
  if (saved) out.push(`${nickOf(pal, saved.seat)} sorted me out. It was the ${CALM_WORDS[saved.what as Calm].knack}. I'd like it noted that I was very brave.`);
  for (const d of theirs.filter((x) => x.what === "tell").slice(-3)) out.push(delivered(pal, d));
  return out;
}

const DID: Record<Wind, string> = { treat: "gave me a treat", fizzy: "gave me fizzy pop", race: "raced me round the garden", poke: "poked me", late: "read me one more story" };
/** One line in the book that everyone looking after it can read. */
export function noted(pal: Pal, d: Deed & Said): string {
  const n = nickOf(pal, d.seat);
  if (d.what === "tell") return `${n} asked me to say: “${lineOf(d.extra)?.says ?? "something"}”`;
  if (isWind(d.what)) return !d.ok ? `${n} tried it on. I said no.` : `${n} ${DID[d.what]}${d.nth > 2 ? ". Again" : ""}.${d.after === "meltdown" && d.before !== "meltdown" ? " That was the one that did it." : ""}`;
  return !d.ok ? `${n} was nice to me for no reason.` : d.after === "calm" && d.before !== "calm" ? `${n} put me back together with ${CALM_WORDS[d.what].knack}.` : `${n} tried ${CALM_WORDS[d.what].knack}. It helped a bit.`;
}
/** For a message to the friend: said by the person, so nobody is told off. */
export const callFor = (name: string, link: string) => `I've broken ${name} and it's asking for you. ${link}`;
export const inviteFor = (link: string) => `Will you bring up a Finiboo with me? It hatches when you open this. ${link}`;
