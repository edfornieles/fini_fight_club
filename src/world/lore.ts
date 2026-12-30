/** The words on a Finiboo's own page: what it is like, and how it writes its diary.
 *  They read like the back of a good trading card: short, sure of themselves, one odd fact at a time. The line on the card is in cards.ts. */
import type { Family } from "./cards";
import type { WeatherKind } from "../lib/weather";
import type { DiaryEntry } from "../lib/moodSources";

/** The same thing always gets the same one of a few lines, and two things next to each other rarely share one. */
const pick = <T,>(lines: readonly T[], seed: string) => lines[[...seed].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7) % lines.length];

const FAMILY: Record<Family, string> = {
  BTC: "It hides one shiny thing somewhere new each night, then draws itself a map.",
  ETH: "On clear nights its feet leave the ground by about the height of a biscuit.",
  SOL: "It hums at one exact note while thinking. Nearby spoons join in.",
  DOGE: "It can smell a sandwich through three closed doors.",
  BNB: "The spot where it slept stays warm for a whole day.",
  UNI: "It glows brighter when it's fibbing, so it has given up fibbing.",
  LINK: "It weighs less on Mondays. Nobody has found out why.",
  AVAX: "Leave it by a sunny window and it takes on the shape of the window.",
  MATIC: "Tickle its head and a small cloud of spores comes out. They smell of rain.",
  XTZ: "It sleeps facing the sun and wakes up a little taller.",
};
const EACH: Record<number, (name: string) => string> = {
  1077: (n) => `${n} can stand still for nine hours. Birds have moved in twice.`,
  1029: (n) => `The pan ${n} carries is always warm, even in snow. Soup made in it tastes of whatever you miss most.`,
  1081: (n) => `${n}'s footprints dry in a different colour every day. On its very best days they come out gold.`,
  1068: (n) => `The crystals on ${n} ring when a storm is two days away. It has only been wrong once, and that storm was late.`,
  1046: (n) => `When ${n} walks into a room, every light in it gets slightly brighter. It has never once mentioned this.`,
  1045: (n) => `${n} opens at dawn and shuts at dusk. Tap it after dark and it pretends to be a vase.`,
  121: (n) => `${n}'s heart beats in time with whatever song is closest. Two songs at once makes it sneeze.`,
  1083: (n) => `${n} buries a coin wherever it has been happy. There are eleven under one park bench.`,
  1024: (n) => `${n} keeps a pencil behind each ear and has forgotten about both. It once revised for an eye test.`,
  1179: (n) => `One flap from ${n} can dry a whole washing line. It has never given back the socks.`,
  1095: (n) => `The flame on ${n}'s tail turns blue when it's thinking. Marshmallows have learned to keep their distance.`,
  10: (n) => `${n} can hold its breath for forty minutes. It uses this mainly to win arguments.`,
  1214: (n) => `${n} leaves a new colour on everything it hugs. No two hugs have ever matched.`,
  1004: (n) => `Look at ${n} through a keyhole and you'll see one star more than there should be.`,
  1052: (n) => `The stripes on ${n} go round once every hour. Bakers used to set their ovens by them.`,
  1075: (n) => `${n} runs on eleven minutes of sleep and one very strong opinion. Its ears pick up radio from the next town.`,
  1145: (n) => `${n} is so quick that its reflection arrives a second later. It waits for it, to be polite.`,
  1030: (n) => `${n} blinks in code. So far it has spelled out a shopping list and half a poem.`,
  1563: (n) => `${n} is weighed every spring. The answer is always "no".`,
  1071: (n) => `Hold ${n} up to a wilting plant and the plant will sit up straight. So will most people.`,
  1565: (n) => `${n}'s eyes match tomorrow's moon, never tonight's. Sailors used to ask it for directions.`,
  1207: (n) => `${n} shrinks by a third in the rain and grows it back by lunch. The missing third has never been found.`,
  112: (n) => `Drop ${n} from a table and it bounces eleven times. It counts them out loud and is always delighted by the last one.`,
  1020: (n) => `${n} leaves perfect chocolate footprints. Follow them and you'll find a cupboard.`,
  2078: (n) => `${n} carries lunch for six and has never said who the other five are.`,
  1003: (n) => `Hold ${n} to your ear and you can hear the sea. Hold it longer and you can hear it asking to be put down.`,
  1034: (n) => `${n} only shines where nobody has looked before. Explorers follow it. It follows butterflies.`,
  1039: (n) => `${n} unrolls one new leaf for every secret it's told. It has forty-one.`,
  1251: (n) => `Blow gently across the top of ${n} and it plays a low G. Blow hard and it leaves.`,
  1: (n) => `${n} has been mistaken for a stick, a wand and a very small tree. It answered to all three.`,
};
/** What there is to know about it, one line longer than fits on its card. */
export const loreOf = (tokenId: number, family: Family | undefined, name: string) =>
  EACH[tokenId]?.(name) ?? (family ? FAMILY[family] : `Nobody has written ${name} down yet. All we know is that something keeps moving the biscuits.`);

// ---- the diary, in its own words
const SKIES: Record<WeatherKind, readonly string[]> = {
  clear: ["Lay in the sun until I was the same temperature as toast.", "My shadow was excellent today. Very sharp. We went everywhere together.", "Found the warmest stone in the world. Told nobody."],
  "clear-night": ["Counted the stars. One of them moved, so I started again.", "The moon followed me all the way home. I walked slowly so it could keep up."],
  partly: ["Raced a cloud's shadow across the whole field. It cheats.", "Sun, cloud, sun, cloud. I took my hat off nine times.", "One cloud looked exactly like me. I waved. It turned into a boat."],
  grey: ["The sky had its blanket on, so I got mine.", "Grey all day. I was the brightest thing for miles.", "The clouds came down low to listen. I told them a good one."],
  fog: ["Lost my own feet at ten. Found them again by lunch.", "Said hello to a tree for quite a while. In my defence, it was foggy.", "Took a bite of the fog. Tastes of cold spoon."],
  drizzle: ["The kind of rain that can't make its mind up. I stood in it until it did.", "Got wet so slowly that I didn't notice until I squelched."],
  rain: ["Four hundred and six drops landed on my leaf. I was only out for a minute.", "Jumped in a puddle. It was deeper than it looked. I was braver than I looked.", "Every worm came up to say hello. I now know nine worms.", "Borrowed a big leaf. The rain played a drum solo on it."],
  downpour: ["The puddles joined up. I now live by the sea.", "It rained upwards at one point. I have witnesses. They're worms."],
  storm: ["The sky shouted all night. I shouted back once. We've agreed to leave it there.", "Counted between the flash and the bang. Got to three. Hid at two."],
  hail: ["The sky threw peas at me. Frozen ones. I kept the biggest.", "Wore a saucepan all day. Not one regret."],
  ice: ["Went down the hill without moving my legs. Went down it again.", "Everything had a glass coat on. I knocked on a leaf and it rang."],
  snow: ["Made a smaller me out of snow. It's a better listener than most.", "Caught a snowflake shaped like a tiny gate. It went before I could go through.", "I was the first feet in the snow. Biggest honour of my life."],
  "heavy-snow": ["Dug a tunnel to the front door. Then a second one, for guests.", "The snow is taller than me now. We've measured, back to back."],
  wind: ["Opened my mouth outside and the wind played a note on me.", "I flew. Only a bit, and only backwards, but I flew."],
  hot: ["So hot that I slid down the wall and stayed there.", "Ate an ice cream so fast that my ears went cold."],
  frost: ["My breath came out as little clouds. I named four of them.", "The puddle had a lid on. I tapped it. Something tapped back."],
};
const MATCHES = {
  Beat: ["Ran round the garden with my arms out. Still am, as I write this.", "Shouted so loud that a bird fell off its branch. It's fine. It supports us too.", "I kicked every kick from the sofa. You're welcome, everyone."],
  "Lost to": ["We don't talk about it. I've been under the scarf since the whistle.", "I've written to the referee. In crayon. In capitals.", "Had one long sigh. A door closed by itself."],
  "Drew with": ["Nobody won, so I hugged both ends of the scarf.", "One point. I've put it somewhere safe."],
  "Playing now": ["It's ON. This page is wobbly because I'm jumping.", "Writing this with one eye. The other one's on the ball."],
  "Next up": ["Already wearing the scarf. In bed. In the bath.", "Can't sleep. Practised my celebration eleven times."],
} as const;
/** Everything else it can be linked to. The keys are DiaryEntry.page. */
const PAGES: Record<string, readonly string[]> = {
  up: ["Went up today. I stood on a chair to keep up.", "Woke up taller. Measured twice. Told the wall.", "Something good happened to a lot of people at once and I got the crumbs."],
  down: ["Went down today. I walked everywhere slowly, to match.", "My ears wouldn't stand up. I let them have the day off.", "A droopy one. I watered it anyway."],
  // Aliboo's: she likes it when chips are down (world/fixedLinks.ts).
  chipsdown: ["Chips are down. I wore my good shoes, for nobody.", "A lovely quiet day at the chip shop. I hummed all the way past.", "He'll be polishing his glasses. I sent a card. Unsigned."],
  chipsup: ["Chips are up. I'm not sulking. I'm resting my face.", "Everyone's so pleased with him. I went home by the back stairs.", "He had a good day. I moved his ladder a tiny bit to the left."],
  level: ["Nothing moved. I respect that.", "A flat day. I had it with jam."],
  moon: ["The Moon looked in. I looked back. Neither of us blinked.", "Asked the Moon what it does all day. It said nights.", "Left a biscuit on the windowsill for it. Gone by morning.", "It was hiding behind a chimney. I could see it the whole time."],
  moonfull: ["Too bright to sleep. I read a whole book by my own ears."],
  lights: ["The sky did its big curtain. I clapped at every fold.", "Went green for an hour. It suits me."],
  lightsquiet: ["The Sun kept to itself. I hummed so it wasn't lonely.", "Only a faint one tonight. I waved at it in case.", "Sat up for the lights. They sat up for me. We both nodded off."],
  sea: ["Big waves. I said 'ooh' at every one, and it takes a while.", "The sea shouted my name wrong all day."],
  seaflat: ["The sea was flat enough to iron on.", "Small waves. They came all that way just to tickle my feet.", "Counted waves until I ran out of numbers. There were more waves."],
  ground: ["Felt the Earth roll over. Told it to go back to sleep.", "Put my ear on the floor. It's never quite silent down there.", "Stood very still so I could tell which of us was moving."],
  groundloud: ["The planet fidgeted all day. So did I."],
  wonder: ["So many people thought about it at once that my head hummed.", "A crowd came through. One of them left a hat."],
  wonderquiet: ["Just a few of us thinking about it today. The good ones.", "A quiet day. I thought about it extra, to make up the numbers.", "I kept the light on in case anybody else wanted to come and think."],
};
const HOURS: Record<string, readonly string[]> = {
  Morning: ["Woke up before my legs did."], Afternoon: ["Chased a thing. Never found out what it was. Good chase."],
  Evening: ["Sat and watched the light go. It does it every day and I still clap."], Bedtime: ["Lay down for one minute. That's the last thing I remember."],
};

export type Page = { when: string; at?: number; words: string; /** What really happened, when that is worth saying plainly. */ fact?: string };

/** What it writes about a day in the life of its town or team. */
export function pageAbout(tokenId: number, e: DiaryEntry): Page {
  const seed = `${e.when} ${tokenId}`;
  if (e.weather) return { when: e.when, at: e.at, words: pick(SKIES[e.weather], seed), fact: e.text };
  if (e.page && PAGES[e.page]) return { when: e.when, at: e.at, words: pick(PAGES[e.page], seed), fact: e.text };
  const match = (Object.keys(MATCHES) as (keyof typeof MATCHES)[]).find((k) => e.text.startsWith(k));
  if (match) return { when: e.when, at: e.at, words: pick(MATCHES[match], seed), fact: match === "Next up" ? `${e.text}, ${e.when}` : e.text };
  return HOURS[e.when] ? { when: e.when, words: pick(HOURS[e.when], seed) } : { when: e.when, words: e.text };
}
/** One page for each day, newest first, never the same sentence twice. */
export function pagesAbout(tokenId: number, diary: readonly DiaryEntry[]): Page[] {
  const used = new Set<string>();
  return diary.filter((e) => !/^(League|Form)/.test(e.when)).flatMap((e) => {
    let page = pageAbout(tokenId, e);
    const lines: readonly string[] = e.weather ? SKIES[e.weather] : PAGES[e.page ?? ""] ?? [];
    if (used.has(page.words)) { const fresh = lines.find((l) => !used.has(l)); if (fresh) page = { ...page, words: fresh }; else return []; }
    used.add(page.words);
    return [page];
  });
}

/** Pages written before the words were redone, in today's words. `won`: how many battles it came on in and won. */
export function retold(text: string, won: number): string {
  const rival = /^We (beat|lost to) (.+?)(?: together\.| today\.|\. |!)/.exec(text), who = rival?.[2].replace(/^(Player|Another player's) team$/, "another player's team");
  if (rival?.[1] === "beat" && !won) return `The team beat ${who}. I stayed on the bench and shouted advice. You're welcome.`;
  if (/getting braver/.test(text)) return `We beat ${who} today. I did the squeak. It works.`;
  if (/even harder/.test(text)) return `We lost to ${who}. I'd like it written down that I bounced beautifully.`;
  const fed = /^You gave me (.+?) at the offering tray/.exec(text);
  if (fed) return `You gave me ${fed[1]}. Gone in four seconds. A personal best.`;
  return text.replace(/Player team|Another player's team/, "another player's team");
}
/** One diary from both, newest first. Pages with no day of their own are about today. */
export const inOrder = (pages: readonly Page[], now: number) => pages.map((p) => ({ ...p, at: p.at ?? now })).sort((a, b) => b.at - a.at);
