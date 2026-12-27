/** Once a day your favourite goes off exploring and comes back with something. When is worked out from the clock,
 *  with the same sums as Trips.java, so the widget shows it leaving and coming home without the app being open. */
import type { Pose } from "./props";
import { mix } from "./visits";

export type FindId = "pond" | "duck" | "snowman" | "igloo" | "windmill" | "sunflower" | "deckchair" | "campfire" | "lantern" | "goal" | "flag" | "trophy" | "football" | "gnome" | "beehive" | "fountain" | "scarecrow"
  | "arcade" | "robot" | "rocket" | "knight" | "rook" | "board" | "balloons" | "cake" | "bunting" | "lamp" | "telescope" | "tent" | "mushroom";

/** Minutes, counted from a midnight long ago on the wall clock. */
export const minuteOf = (t: Date) => Math.floor(t.getTime() / 60_000) - t.getTimezoneOffset();
const DAY = 1440, SOON = 30, LAST = 21 * 60;

export type Outing = { day: number; leaves: number; back: number };
/** The day's outing, or null on a day with none. `met` is the minute you chose it: that first day it pops out soon after, if there's time. */
export function outing(fini: number, day: number, met: number): Outing | null {
  const from = Math.floor(met / DAY);
  if (!met || day < from) return null;
  let leaves = day * DAY + 9 * 60 + (mix(fini, day, 5) % 120), long = 90;
  if (day === from && met + SOON > leaves) { leaves = met + 10; long = 20; }
  return leaves + long > day * DAY + LAST ? null : { day, leaves, back: leaves + long };
}
export type Trip = { state: "home" | "packing" | "away" | "back"; leaves: number; back: number; day: number };
/** What it is up to now. "back" means it has something for you: `opened` is the day of the last thing you unwrapped. */
export function tripNow(fini: number, now: number, met: number, opened: number): Trip {
  const day = Math.floor(now / DAY), today = outing(fini, day, met), at = (state: Trip["state"], o: Outing | null): Trip => ({ state, leaves: o?.leaves ?? 0, back: o?.back ?? 0, day: o?.day ?? 0 });
  if (today && now >= today.leaves && now < today.back) return at("away", today);
  let last = today && now >= today.back ? today : null;
  for (let d = day - 1; !last && d >= day - 3; d--) last = outing(fini, d, met);
  if (last && last.day > opened) return at("back", last);
  if (today && now < today.leaves && now >= today.leaves - SOON) return at("packing", today);
  return at("home", today && now < today.leaves ? today : outing(fini, day + 1, met));
}
/** Who looks after the place while it's out. */
export function sitter(fini: number, all: number[], day: number) {
  const others = all.filter((f) => f !== fini);
  return others.length ? others[mix(fini, day, 6) % others.length] : 0;
}
export const clockTime = (minute: number) => `${Math.floor((minute % DAY) / 60)}:${String(minute % 60).padStart(2, "0")}`;

type Find = { name: string; from: string[]; when: Pose[]; story: string };
export const FINDS: Record<FindId, Find> = {
  pond: { name: "A pond", from: ["weather"], when: ["rain"], story: "It rained and rained, and then there was a pond. I carried it home very, very carefully." },
  duck: { name: "A large duck", from: ["weather"], when: ["rain", "storm"], story: "I followed a duck to see where ducks go. It turned round. It had been following me." },
  snowman: { name: "A snowman", from: ["weather"], when: ["snow", "cold"], story: "We met on a hill. I said hello for an hour. Good listener." },
  igloo: { name: "An igloo", from: ["weather"], when: ["snow", "cold"], story: "I built it in one go. Then I noticed I was inside. Then I invented the door." },
  windmill: { name: "A windmill", from: ["weather", "battery"], when: ["storm", "toast", "charged", "plugged"], story: "The wind took my hat, so I took something of the wind's. Fair's fair." },
  sunflower: { name: "A very tall flower", from: ["weather", "company", "investments", "daylight"], when: ["sun", "bigup"], story: "It looked at the sun all day, so I stood in front. Now it looks at me." },
  deckchair: { name: "A deckchair", from: ["weather"], when: ["hot", "sun"], story: "It folded up with me in it, twice. The third time we came to an agreement." },
  campfire: { name: "A campfire", from: ["weather", "daylight"], when: ["cold", "fog", "evening"], story: "Everyone sat round it telling scary stories. Mine was about running out of biscuits." },
  lantern: { name: "A lamp for the path", from: ["weather", "daylight"], when: ["fog", "evening"], story: "It was so dark I bumped into it. It said ding. I said sorry. It lit up." },
  goal: { name: "Our own goal", from: ["football"], when: ["match", "loss"], story: "They were getting a new net. I asked very nicely for the old one, and only cried a bit." },
  flag: { name: "The big flag", from: ["football"], when: ["loss", "match"], story: "Win or lose, somebody has to hold the flag. I held it all the way home." },
  trophy: { name: "The cup", from: ["football", "chess"], when: ["win", "bigwin", "checkmate"], story: "They left the cup next to me for one second. ONE second. We'll give it back on Tuesday." },
  football: { name: "The match ball", from: ["football"], when: ["win", "bigwin", "match"], story: "It came over the fence and landed on my head. I've decided that counts as a save." },
  gnome: { name: "A gnome", from: ["company", "investments"], when: ["level", "shut"], story: "He was standing very still, so I stood very still. He won. I had to bring him home." },
  beehive: { name: "A beehive", from: ["company", "investments"], when: ["up", "rebound"], story: "The bees said business is booming. I think they said booming. It was mostly buzz." },
  fountain: { name: "A fountain", from: ["company", "investments"], when: ["bigup", "up"], story: "You throw in a coin and make a wish. I threw in a button. I wished for a coin." },
  scarecrow: { name: "A scarecrow", from: ["company", "investments"], when: ["down", "bigdown"], story: "Things looked a bit droopy, so I found someone to keep an eye on it all. He has two eyes." },
  arcade: { name: "An arcade machine", from: ["steam"], when: ["game"], story: "It only takes old coins. I've been paying in raisins, and it hasn't noticed." },
  robot: { name: "A small robot", from: ["steam", "battery"], when: ["game", "charged", "halfway"], story: "I taught it to wave. Then it taught me to beep. I think we're best friends. Beep." },
  rocket: { name: "A rocket", from: ["steam", "countdown", "battery"], when: ["game", "packed", "charged"], story: "I went to the moon and back. It was shut." },
  knight: { name: "A stone horse", from: ["chess"], when: ["checkmate", "chess"], story: "He only walks in an L shape. It took us ages to get home." },
  rook: { name: "A castle", from: ["chess"], when: ["chess"], story: "It's quite small for a castle. I'm quite small for a king. It works." },
  board: { name: "A table with a game on", from: ["chess"], when: ["chess", "checkmate"], story: "Two snails have been playing on it since spring. It's nearly somebody's turn." },
  balloons: { name: "Three balloons", from: ["countdown"], when: ["balloon"], story: "I held on too tight and saw the whole town from above. You have a very nice roof." },
  cake: { name: "A cake on a stand", from: ["countdown"], when: ["cake", "packed"], story: "The baker said only one slice each. So I brought all of it, and I'll wait for more people." },
  bunting: { name: "Bunting", from: ["countdown", "football"], when: ["balloon", "win", "packed"], story: "There was a party in the next field. I helped take it down, and some of it fell into my bag." },
  lamp: { name: "A battery lamp", from: ["battery"], when: ["halfway", "flat", "plugged"], story: "It runs on hugs. I've tested it. All afternoon." },
  telescope: { name: "A telescope", from: ["daylight", "weather"], when: ["evening", "asleep"], story: "I looked at a star. Then I looked through the other end, and it was a very small me." },
  tent: { name: "A tent", from: ["daylight"], when: ["morning", "sun"], story: "I camped for ten whole minutes. There was a noise outside. It was my tummy." },
  mushroom: { name: "Mushroom seats", from: ["daylight"], when: ["morning", "evening"], story: "A snail offered me a seat. We sat. He told me about lettuce. It got dark." },
};
export const FIND_IDS = Object.keys(FINDS) as FindId[];

/** Something new, as close as it can be to what's going on: today's news first, then its link, then anything at all. */
export function chooseFind(owned: string[], source: string, pose: string, day: number): FindId | null {
  const left = FIND_IDS.filter((f) => !owned.includes(f)), linked = left.filter((f) => FINDS[f].from.includes(source)), best = linked.filter((f) => (FINDS[f].when as string[]).includes(pose));
  const from = [best, linked, left].find((l) => l.length);
  return from ? from[mix(day, from.length, 7) % from.length] : null;
}
