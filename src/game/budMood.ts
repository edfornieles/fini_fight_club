/** Each Fini has a lasting personality (from their token) and a mood that changes with what happened. */
const pick = <T,>(list: T[], seed: number) => list[Math.abs(seed) % list.length];
const hash = (n: number) => { let x = n * 2654435761; x ^= x >>> 15; return Math.abs(x | 0); };

const TRAITS = ["a giggly joker who loves puns", "a dreamy stargazer who notices tiny beautiful things", "a brave little show-off who loves winning", "a shy sweetheart who opens up slowly", "a curious inventor full of wild ideas", "a cosy homebody who loves naps and blankets", "a bouncy sporty one who can't sit still", "a gentle worrier who needs reassurance", "a cheeky prankster with a big heart", "a wise old soul who says thoughtful things"];
const QUIRKS = ["hums when happy", "is a little scared of thunderstorms", "collects shiny pebbles", "can't keep a secret about snacks", "talks to the bonsai tree", "is learning to whistle", "keeps a secret dance move", "loves counting stars", "is afraid of the dark but won't admit it", "wants to visit the sea one day"];

export function personality(tokenId: number): string {
  return `${pick(TRAITS, hash(tokenId))}; ${pick(QUIRKS, hash(tokenId + 7))}`;
}

type MoodInput = { tokenId: number; energy: number; lostLast?: string | null; wonLast?: string | null; daysAway: number };
/** A mood and the reason for it. Some moods mean the Fini needs cheering up. */
export function moodFor({ tokenId, energy, lostLast, wonLast, daysAway }: MoodInput): { mood: string; why: string; needsCheer: boolean } {
  if (daysAway >= 3) return { mood: "lonely", why: `you haven't seen your friend for ${Math.round(daysAway)} days and missed them a lot`, needsCheer: true };
  if (lostLast) return { mood: "sad and a bit embarrassed", why: `you lost a battle against ${lostLast} recently and keep thinking about it`, needsCheer: true };
  if (energy <= 1) return { mood: "tired and a bit grumpy", why: "you're worn out from battling and your tummy is rumbling", needsCheer: true };
  if (wonLast) return { mood: "proud and bouncy", why: `you just beat ${wonLast} together`, needsCheer: false };
  const day = Math.floor(Date.now() / 864e5);
  const daily: [string, string, boolean][] = [
    ["bubbly", "the sun is out and you feel great", false],
    ["dreamy", "you had a funny dream last night", false],
    ["silly", "you can't stop giggling at nothing", false],
    ["a bit worried", "you're nervous about the next cup battle", true],
    ["a bit gloomy", "it's rainy and you feel a bit blue for no reason", true],
    ["excited", "you've been thinking up a new game to play", false],
  ];
  const [mood, why, needsCheer] = pick(daily, hash(tokenId + day));
  return { mood, why, needsCheer };
}
