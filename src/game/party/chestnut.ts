/**
 * Hot chestnut. A chestnut from the fire is going to pop. While you hold it you gather points; if it pops on you, you
 * lose what you gathered from that one. Time only counts while somebody holds it, so a slow message costs nobody.
 */
import { createRng } from "../rng";

export const CHESTNUTS = 3;
/** Everyone has it at least this long, so it can't be slapped straight back. */
export const LEAST = 0.6;
/** Nobody can hold on for ever: a fuse is never longer than this. */
const SHORT = 4, LONG = 13;
export const POINTS = 10;

export const fuses = (seed: number): number[] => {
  const rng = createRng(seed);
  return Array.from({ length: CHESTNUTS }, () => SHORT + rng.next() * (LONG - SHORT));
};
/** How long each turn of yours lasted, a list for each chestnut. */
export type Holds = number[][];

export type Toss = {
  /** Who has it. */
  mine: boolean;
  /** Burned so far, up to the start of this turn. */
  spent: number;
  /** Seconds each has gathered from this one. */
  held: [number, number];
  popped: boolean;
  /** Turns so far. */
  turns: number;
};
/** Works out one chestnut from what both phones have said. Whoever goes first swaps each time. */
export function toss(fuse: number, n: number, first: boolean, mine: number[] = [], theirs: number[] = []): Toss {
  let yours = (n % 2 === 0) === first, spent = 0, turns = 0;
  const held: [number, number] = [0, 0], at = [0, 0];
  for (;;) {
    const who = yours ? 0 : 1, next = (yours ? mine : theirs)[at[who]];
    if (next === undefined) return { mine: yours, spent, held, popped: false, turns };
    at[who]++;
    turns++;
    held[who] += next;
    spent += next;
    if (spent >= fuse - 0.001) return { mine: yours, spent, held, popped: true, turns };
    yours = !yours;
  }
}
export const gathered = (seconds: number) => Math.round(seconds * POINTS);
/** Points so far, yours then theirs. A chestnut only pays once it has popped, to the one who wasn't holding it. */
export function chestnutScore(all: number[], first: boolean, mine: Holds, theirs: Holds): [number, number] {
  const sum: [number, number] = [0, 0];
  all.forEach((fuse, n) => {
    const t = toss(fuse, n, first, mine[n], theirs[n]);
    if (t.popped) sum[t.mine ? 1 : 0] += gathered(t.held[t.mine ? 1 : 0]);
  });
  return sum;
}

/** How long to hold it this time. `luck`, 0 to 1, is how often it lets go just before the pop without knowing why. */
export function autoHold(roll: number, sense: number, luck: number, t: Toss, fuse: number): number {
  // Braver early on, when it can hardly pop yet.
  const calm = Math.max(0, 1 - t.spent / LONG), hold = LEAST + 0.25 + roll * (0.8 + 2.4 * calm);
  const left = fuse - t.spent;
  return hold >= left && left > LEAST + 0.1 && sense < luck * 0.8 ? left - 0.08 : hold;
}
