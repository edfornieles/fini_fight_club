/** What two friends are playing: which games, whose turn it is to win, and the state of the game under way. */
import { isLivePlay, type LivePlay } from "../game/dojo/live";
import { isRacePlay, type RacePlay } from "../game/rally/duel";
import { isPartyPlay, PARTY, partyKinds, type PartyKind, type PartyPlay } from "../game/party/party";
import { roster } from "../game/run/roster";
import { numberFrom } from "./room";

export const GAMES = {
  battle: { name: "Battle", goal: "Knock out all three of theirs.", minutes: 1 },
  race: { name: "Race", goal: "Three laps. First over the line.", minutes: 2 },
  ...PARTY,
} as const;
export type Kind = keyof typeof GAMES;
export const kinds = Object.keys(GAMES) as Kind[];
/** One game, or a set of three. */
export type Choice = Kind | "set";
/** What an invitation says. api/_lib/share.js has the same words for the preview. */
export const DARES: Record<Choice, string> = {
  set: "First to three wins?",
  battle: "Battle me.",
  race: "Race me.",
  statues: "Play Statues with me.",
  chestnut: "Play Hot chestnut with me.",
  berries: "Play Bluff berries with me.",
};

export const isParty = (k: Kind): k is PartyKind => k in PARTY;
/** One game you picked, or first to three wins with the games in a mixed-up order. `small` leaves out battles and races. */
export type Plan = { to: 1 | 3; kind?: Kind; small?: boolean };
export type Table = {
  /** Who came along. */
  faces: number[];
  plan?: Plan;
  /** Counts every game of the visit. 0 is before the first. */
  round: number;
  /** The round this set began at. */
  set: number;
  /** Yours, then theirs, in this set. */
  score: [number, number];
  /** The last round whose winner has been counted. */
  settled: number;
  battle?: LivePlay;
  race?: RacePlay;
  party?: PartyPlay;
  /** How your last game ended, for a friend who is still looking at it. */
  was?: { round: number; battle?: LivePlay; race?: RacePlay; party?: PartyPlay };
};
export const emptyTable = (faces: number[]): Table => ({ faces, round: 0, set: 0, score: [0, 0], settled: 0 });

const count = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
const isGame = (t: Pick<Table, "battle" | "race" | "party">) =>
  (t.battle === undefined || isLivePlay(t.battle)) && (t.race === undefined || isRacePlay(t.race)) && (t.party === undefined || isPartyPlay(t.party));
/** Anyone with the link can send anything, so nothing is used before it has been looked at. */
export function isTable(x: unknown): x is Table {
  const t = x as Table;
  return (
    !!t && Array.isArray(t.faces) && t.faces.length === 3 && t.faces.every((id) => roster.some((f) => f.tokenId === id)) &&
    count(t.round) && count(t.set) && count(t.settled) && Array.isArray(t.score) && t.score.length === 2 && t.score.every(count) &&
    (t.plan === undefined || ((t.plan.to === 1 || t.plan.to === 3) && (t.plan.kind === undefined || kinds.includes(t.plan.kind)) && (t.plan.small === undefined || typeof t.plan.small === "boolean"))) &&
    isGame(t) && (t.was === undefined || (!!t.was && count(t.was.round) && isGame(t.was)))
  );
}

/** The game of a round, the same on both phones. In a set every game comes round before one comes back. */
export function kindOf(code: string, plan: Plan, round: number): Kind {
  if (plan.kind) return plan.kind;
  const all: Kind[] = plan.small ? partyKinds : kinds, turn = Math.floor((round - 1) / all.length);
  const deck = [...all].sort((a, b) => numberFrom(`${code}-${turn}-${a}`) - numberFrom(`${code}-${turn}-${b}`));
  return deck[(round - 1) % all.length];
}
/** Somebody has won enough. A single game ends the set even if it was drawn. */
export const setOver = (t: Table) => !!t.plan && t.round > 0 && t.settled === t.round && (t.plan.to === 1 || Math.max(...t.score) >= t.plan.to);

const clean = { battle: undefined, race: undefined, party: undefined };
/** What one phone last said about a game, even if it has gone on to the next. */
export const heardOf = (t: Table | undefined, round: number) => (t?.round === round ? t : t?.was?.round === round ? t.was : undefined);
/** Clears the table for what comes next, keeping how the last game ended. */
export const moveOn = (t: Table, next: Partial<Table>): Partial<Table> => ({ ...(t.round && next.round !== t.round ? { was: { round: t.round, battle: t.battle, race: t.race, party: t.party } } : {}), ...next });
export const begin = (plan: Plan, round: number): Partial<Table> => ({ ...clean, plan, round, set: round, score: [0, 0], settled: round - 1 });
/** On to the next game of the set. */
export const onward = (t: Table): Partial<Table> => ({ ...clean, round: t.round + 1, settled: t.round });
export function settle(t: Table, winner: "you" | "them" | "draw"): Partial<Table> {
  if (t.settled >= t.round) return {};
  return { settled: t.round, score: [t.score[0] + Number(winner === "you"), t.score[1] + Number(winner === "them")] };
}
/** Somebody between sets joins whatever is going on. One already begun has to finish first, so they join the one after. */
export function follow(mine: Table, theirs: Table | undefined): Partial<Table> | null {
  if (!theirs?.plan || theirs.round <= mine.round || setOver(theirs)) return null;
  const begun = !!(theirs.battle?.order || theirs.race?.at || theirs.party?.ready || theirs.settled === theirs.round);
  const next = { ...theirs, ...(begun ? onward(theirs) : {}) };
  const [them, you] = next.score;
  return { ...clean, plan: next.plan, round: next.round, set: next.set, settled: next.round - 1, score: [you, them] };
}
/** Both chose a game in the same moment. The first of the two gets their way. */
export function giveWay(mine: Table, theirs: Table | undefined, first: boolean): Partial<Table> | null {
  if (first || !mine.plan || !theirs?.plan || theirs.round !== mine.round || mine.set !== mine.round || theirs.set !== theirs.round || mine.settled === mine.round) return null;
  if (theirs.plan.to === mine.plan.to && theirs.plan.kind === mine.plan.kind && theirs.plan.small === mine.plan.small) return null;
  return begin(theirs.plan, mine.round);
}
