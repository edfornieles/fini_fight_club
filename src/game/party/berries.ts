/**
 * Bluff berries. You each turn one of three berries sour for the other, and wave at one of them. It may be the sour
 * one, or not. Then you each pick one of theirs. A point for every face you make them pull.
 */
export const ROUNDS = 4;
/** When it is level after those, up to this many more. */
const EXTRA = 3;
export const HIDE_TIME = 12, PICK_TIME = 10;
/** `sour` is only said once both have picked. */
export type Round = { wave?: number; pick?: number; sour?: number; /** For somebody whose Finiboo is choosing by itself: one that is surely sweet, if it can smell it. */ sweet?: number };

export type Stage = "hide" | "pick" | "show";
export function stageOf(mine: Round = {}, theirs: Round = {}): Stage {
  if (mine.wave === undefined || theirs.wave === undefined) return "hide";
  return mine.pick === undefined || theirs.pick === undefined || theirs.sour === undefined || mine.sour === undefined ? "pick" : "show";
}
/** Points so far, yours then theirs, and whether it is over. */
export function berryScore(mine: Round[], theirs: Round[]): { score: [number, number]; over: boolean; played: number } {
  const score: [number, number] = [0, 0];
  let played = 0;
  for (; stageOf(mine[played], theirs[played]) === "show"; played++) {
    score[0] += Number(theirs[played].pick === mine[played].sour);
    score[1] += Number(mine[played].pick === theirs[played].sour);
  }
  const lead = Math.abs(score[0] - score[1]);
  return { score, played, over: played >= ROUNDS + EXTRA || (played >= ROUNDS && lead > 0) || (played < ROUNDS && lead > ROUNDS - played) };
}

type Roll = () => number;
const other = (roll: Roll, ...not: number[]) => {
  const left = [0, 1, 2].filter((i) => !not.includes(i));
  return left[Math.floor(roll() * left.length)];
};
/** Hides like somebody who has been fooled before: about as often a bluff as the truth. */
export function autoHide(roll: Roll): { sour: number; wave: number } {
  const sour = other(roll);
  return { sour, wave: roll() < 0.4 ? sour : other(roll, sour) };
}
export const autoPick = (roll: Roll, wave: number, sweet?: number): number => sweet ?? (roll() < 0.36 ? wave : other(roll, wave));
/** `nose`, 0 to 1, is how often a Finiboo on its own smells a sweet one. */
export const smells = (roll: Roll, nose: number, sour: number): number | undefined => (roll() < nose * 0.45 ? other(roll, sour) : undefined);
