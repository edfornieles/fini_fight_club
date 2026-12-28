/**
 * Team-ups: two Finiboos who stand next to each other and do something together. Which families go
 * together is never said in the game. A player finds out by trying, and each one found goes in the notebook.
 *
 * Every family belongs to two of the ten, so any three Finiboos are likely to have one between them, and
 * who stands in the middle decides which.
 */
import type { DojoUnit } from "./types";

type Family = DojoUnit["family"];
export type TeamUpId =
  "rainbow" | "blossom" | "ring" | "spurt" | "toasted" | "rider" | "squire" | "fetch" | "liftoff" | "meteors";

export interface TeamUp {
  id: TeamUpId;
  pair: readonly [Family, Family];
  name: string;
  /** What happens, as the battle tells it. */
  story: string;
  /** What it does, in numbers. */
  does: string;
  /** For whoever steps in. */
  front?: { hp?: number; atk?: number; mega?: number; shield?: true };
  /** For everyone on the team still standing. */
  all?: { hp?: number; atk?: number };
  /** Health knocked off the rival in front, or off every rival. Never the last bit of it. */
  hurt?: { front?: number; all?: number };
}

export const TEAM_UPS: readonly TeamUp[] = [
  { id: "rainbow", pair: ["LINK", "UNI"], name: "Rainbow", story: "A bit of sky, a bit of sparkle", does: "Whole team +2 ♥", all: { hp: 2 } },
  { id: "blossom", pair: ["UNI", "XTZ"], name: "Full Bloom", story: "One touch of the horn and the branches flower", does: "+4 ♥", front: { hp: 4 } },
  { id: "ring", pair: ["XTZ", "MATIC"], name: "Fairy Ring", story: "Mushrooms spring up in a circle", does: "Blocks 1 hit", front: { shield: true } },
  { id: "spurt", pair: ["MATIC", "AVAX"], name: "Growth Spurt", story: "Nobody read the label on that sweet", does: "+2 ♥ and +1 ⚔", front: { hp: 2, atk: 1 } },
  { id: "toasted", pair: ["AVAX", "BNB"], name: "Toasted", story: "Marshmallow, meet dragon", does: "Whole team +1 ⚔", all: { atk: 1 } },
  { id: "rider", pair: ["BNB", "BTC"], name: "Dragon Rider", story: "Every knight wants one", does: "+3 ⚔", front: { atk: 3 } },
  { id: "squire", pair: ["BTC", "DOGE"], name: "Good Boy, Sir", story: "He brought the shield back. Slightly chewed", does: "+1 ♥ and +2 ⚔", front: { hp: 1, atk: 2 } },
  { id: "fetch", pair: ["DOGE", "SOL"], name: "Robo-Fetch", story: "The ball machine is stuck on fast", does: "Rival in front -4 ♥", hurt: { front: 4 } },
  { id: "liftoff", pair: ["SOL", "ETH"], name: "Lift-Off", story: "Three, two, one", does: "Full Mega bar and +1 ⚔", front: { mega: 100, atk: 1 } },
  { id: "meteors", pair: ["ETH", "LINK"], name: "Meteor Shower", story: "Somebody shook the sky", does: "Every rival -2 ♥", hurt: { all: 2 } },
];
export const teamUp = (id: TeamUpId) => TEAM_UPS.find((t) => t.id === id)!;

/** What these two do together, standing side by side in either order. */
export const between = (a: { family: Family } | undefined, b: { family: Family } | undefined): TeamUp | undefined =>
  a && b && TEAM_UPS.find(({ pair: [x, y] }) => (a.family === x && b.family === y) || (a.family === y && b.family === x));
/** The team-ups in this line, each with the place of the one in front. */
export const teamUpsIn = (line: { family: Family }[]) =>
  line.flatMap((u, at) => { const t = between(u, line[at + 1]); return t ? [{ at, t }] : []; });
