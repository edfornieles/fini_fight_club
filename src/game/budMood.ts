/** Each Fini has a lasting personality (from their token) and a mood that changes with what happened. */
const pick = <T,>(list: T[], seed: number) => list[Math.abs(seed) % list.length];
const hash = (n: number) => { let x = n * 2654435761; x ^= x >>> 15; return Math.abs(x | 0); };

const TRAITS = ["a deadpan joker with terrible puns", "a stargazer who notices small, beautiful things", "a show-off who loves winning and says so", "quiet at first, then very funny", "an inventor with too many ideas", "a homebody who takes naps seriously", "restless, sporty, always halfway out of the door", "a worrier who turns up anyway", "a prankster with a big heart", "an old soul who says things that stick"];
const QUIRKS = ["hums without noticing", "is not a fan of thunder", "collects pebbles and can explain each one", "can't keep a secret about snacks", "talks to the bonsai tree", "is learning to whistle, badly", "has a dance move nobody has seen", "counts stars when it can't sleep", "doesn't like the dark and won't admit it", "wants to see the sea one day"];

export function personality(tokenId: number): string {
  return `${pick(TRAITS, hash(tokenId))}; ${pick(QUIRKS, hash(tokenId + 7))}`;
}

type MoodInput = { tokenId: number; energy: number; lostLast?: string | null; wonLast?: string | null; daysAway: number };
/** A mood and the reason for it. Some moods mean the Fini needs cheering up. */
export function moodFor({ tokenId, energy, lostLast, wonLast, daysAway }: MoodInput): { mood: string; why: string; needsCheer: boolean } {
  if (daysAway >= 3) return { mood: "lonely", why: `you haven't seen your friend for ${Math.round(daysAway)} days and missed them a lot`, needsCheer: true };
  if (lostLast) return { mood: "low and a bit embarrassed", why: `you lost a battle against ${lostLast} recently and keep thinking about it`, needsCheer: true };
  if (energy <= 1) return { mood: "tired and a bit short", why: "you're worn out from battling and could eat", needsCheer: true };
  if (wonLast) return { mood: "quietly very proud", why: `you just beat ${wonLast} together`, needsCheer: false };
  const day = Math.floor(Date.now() / 864e5);
  const daily: [string, string, boolean][] = [
    ["cheerful", "the sun is out and you feel great", false],
    ["dreamy", "you had a funny dream last night", false],
    ["silly", "everything seems slightly funny today", false],
    ["a bit worried", "you're nervous about the next cup battle", true],
    ["a bit gloomy", "it's rainy and you feel a bit blue for no reason", true],
    ["excited", "you've been thinking up a new game to play", false],
  ];
  const [mood, why, needsCheer] = pick(daily, hash(tokenId + day));
  return { mood, why, needsCheer };
}
