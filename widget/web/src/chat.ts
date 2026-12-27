/** Talking to your Fini. These replies are written by hand and picked on the phone: free, private and instant.
 *  When the app is built with Fini's own server, the AI answers instead, and this is what it falls back to. */
import type { Reading } from "./native";

/** Checked first, on the phone, whatever else is switched on. A cute answer here could do harm. */
const CRISIS = [
  /suicid/i, /\bkill(ing)? myself\b|\bkill me\b/i, /\bkms\b/i, /\bunalive\b/i, /\bend (it all|my life|things)\b/i, /\btak(e|ing) my (own )?life\b/i,
  /\b(want|wanna|wish|going|ready) (to |i was |i were )?(die|dead|be dead)\b/i, /\bself[- ]?harm/i, /\b(cut|cutting|hurt|hurting|harm|harming) (myself|my (arms?|wrists?|legs?))\b/i,
  /\bbetter off (dead|without me)\b/i, /\bno (reason|point) (to|in) (live|living|being alive|go on|going on)\b/i,
  /\b(don'?t|do not) (want to|wanna) (be here|be alive|live|exist|wake up)\b/i, /\boverdos/i,
];
export const inCrisis = (text: string) => CRISIS.some((r) => r.test(text.replace(/[’‘]/g, "'")));
export const CARE_LINE = "I'm really glad you told me. You matter, and this is too big for just us. Please talk to a person now.";

export type Talk = { name: string; reading: Reading | null; told: string[]; full: number; hour: number; hearts: number };
type Answer = { text: string; remember?: string };

const pick = (list: string[], seed: number) => list[Math.abs(Math.floor(seed)) % list.length];
const JOKES = [
  "What do you call a sleepy bull? A bulldozer. I'll see myself out.",
  "Why did the biscuit go to the doctor? It felt crumby.",
  "What's brown and sticky? A stick. I have one. It's my best one.",
  "Why did the balloon go to school? To get a bit brighter. It just got bigger.",
  "What do clouds wear under their shorts? Thunderpants.",
];
const STORIES = [
  "Once I followed a snail for a whole day. We got as far as the gate. Best holiday ever.",
  "I once found a button and wore it as a hat. For a week I was mayor.",
  "There was a very small moon in a puddle. I said goodnight to it. It wobbled back.",
];
const ASIDE = ["Tell me more. I've got my listening ears on.", "Go on. I'm sitting down for this.", "Hm! And then what?", "I'm nodding. You can't see it, but it's a big nod.", "I'll think about that while I look at a leaf."];

export function reply(text: string, t: Talk, seed = Math.random() * 1e6): Answer {
  const s = text.trim(), r = t.reading, has = (re: RegExp) => re.test(s);
  const fact = s.match(/\b(?:i (?:really )?(?:love|like|enjoy|hate)|my favou?rite \w+ (?:is|are)) (.{2,60}?)[.!?]*$/i);
  if (fact && !/\byou\b/i.test(fact[0])) {
    const told = fact[0].replace(/[.!?]+$/, "").replace(/^i\b/i, "you").replace(/^my\b/i, "your");
    return { text: pick([`${cap(fact[1])}! I'm writing that on a leaf.`, `Good to know. I'll remember about ${fact[1]}.`], seed), remember: told };
  }
  if (has(/\b(remember|know about me|what do i (like|love))\b/i))
    return { text: t.told.length ? `I remember: ${pick(t.told, seed)}. It's on my leaf.` : "Nothing yet! Tell me something you love." };
  if (r && has(/\b(weather|rain|snow|sun|score|match|game|team|won|win|lost|play(ed|ing)?|price|share|stock|invest\w*|money|market|steam|chess|rating|battery|charge|sleeps|how long|news|update|what'?s (up|happening|going on))\b/i))
    return { text: r.problem ? "I tried to look, but I can't see it just now." : `${r.subject ? `${r.subject}: ` : ""}${lower(r.headline, !!r.subject)}. ${r.say}` };
  if (has(/\b(sad|down|upset|lonely|alone|crying|cry|rubbish day|bad day|awful|stressed|anxious|worried|scared|tired of)\b/i))
    return { text: pick(["That sounds hard. I'm sitting right next to you.", "I'm sorry. Do you want quiet, or a silly story?", "Come here. You can tell me all of it, or none of it."], seed) };
  if (has(/\b(hungry|food|snack|eat|strawberr\w+|cookie|cake|cupcake)\b/i))
    return { text: t.full >= 5 ? "I'm so full I'm a circle. Ask me later." : t.full >= 3 ? "I could manage a small one. Or a big one." : "Yes. Whatever it is, yes. The snacks are just there." };
  if (has(/\b(joke|funny|laugh|bored)\b/i)) return { text: pick(JOKES, seed) };
  if (has(/\b(story|tell me (about|something))\b/i)) return { text: pick(STORIES, seed) };
  if (has(/\b(ball|fetch|catch|game)\b/i)) return { text: "Ball? BALL? Press the ball. I'm ready. I was born ready." };
  if (has(/\b(love you|like you|cute|best|adorable)\b/i)) return { text: pick(["I love you more than the big puddle.", "Stop it. No, keep going.", "You're my favourite person, and I've met four."], seed) };
  if (has(/\b(good ?night|night night|bed|sleep\w*|tired)\b/i)) return { text: "Night night. I'll keep one eye open for you." };
  if (has(/\b(bye|see you|got to go|gotta go)\b/i)) return { text: "Bye! I'll be on your home screen. I live there." };
  if (has(/\bhow are you|you ok|how('?s| is) it going|feeling\b/i))
    return { text: t.full === 0 ? "A bit peckish, honestly. But better now." : r?.say || "Very well. I found a warm patch of grass." };
  if (has(/\b(who are you|your name|what are you)\b/i)) return { text: `I'm ${t.name}. I'm a Finiboo. I'm mostly head.` };
  if (has(/^(hi|hello|hey|hiya|yo|morning|good (morning|afternoon|evening))\b/i))
    return { text: t.hour < 6 || t.hour >= 22 ? "Hello! It's very late. This is exciting." : pick(["Hello! I was just thinking about you.", "It's you! Good. I had things to say.", "Hiya. Mind the daisies."], seed) };
  if (has(/\b(thank|thanks|ta|cheers)\b/i)) return { text: "Any time. It's my whole job." };
  if (has(/\?$/)) return { text: pick(["I asked the snail. The snail says yes.", "Hm. I think so? I'm mostly guessing.", "Good question. I'll look into it, slowly."], seed) };
  return { text: pick(ASIDE, seed) };
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const lower = (s: string, yes: boolean) => (yes && !/^[A-Z]{2}/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
