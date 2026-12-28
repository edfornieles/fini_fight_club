/**
 * Dance-off. Notes come down three lanes in time with a tune, and you tap each one as it lands. Every tap is judged on
 * the phone it was made on, so a slow line spoils nobody's timing. Both phones make up the same tune from the same number.
 */
import { createRng } from "../rng";

export const BEAT = 60 / 112;
const BARS = 16, LEAD = 4;
/** Seconds a note can be seen before it lands. */
export const AHEAD = 1.7;
/** How far off a tap may be, in seconds. */
export const NEAT = 0.07, CLOSE = 0.16;
export const LONG = (LEAD + BARS * 4 + 2) * BEAT;
/** This many in a row, and everything counts double. */
export const HOT = 10;

/** Four chords, round and round: the root of each, in steps from A. */
const ROOTS = [0, -4, 3, -2], MINOR = [true, false, false, false];
const hz = (step: number) => 220 * 2 ** (step / 12);
export type Note = { t: number; lane: 0 | 1 | 2; hz: number };
/** In eighths of a bar. It starts slowly, so you learn it by playing it. */
const EASY = [[0, 4], [0, 4, 6], [0, 2, 4]], STEADY = [[0, 2, 4, 6], [0, 2, 4, 5], [0, 3, 4, 6]], BUSY = [[0, 2, 3, 4, 6], [0, 1, 2, 4, 6], [0, 2, 4, 5, 6, 7]];
export function tune(seed: number): Note[] {
  const rng = createRng(seed), all: Note[] = [];
  // Each two bars are played twice, so the second time you know them.
  for (let bar = 0; bar < BARS; bar += 4) {
    const from = bar < 4 ? EASY : bar < 8 ? STEADY : bar < 12 ? [...STEADY, BUSY[0]] : BUSY;
    let lane = 1;
    const phrase = [0, 1].map(() => rng.pick(from).map((at) => {
      lane = Math.max(0, Math.min(2, lane + rng.pick([-1, -1, 1, 1, 0, lane === 1 ? 1 : 0])));
      return { at, lane: lane as Note["lane"] };
    }));
    for (let b = 0; b < 4; b++) {
      const chord = (bar + b) % 4, third = MINOR[chord] ? 3 : 4;
      for (const { at, lane } of phrase[b % 2]) all.push({ t: (LEAD + (bar + b) * 4 + at / 2) * BEAT, lane, hz: hz(12 + ROOTS[chord] + [0, third, 7][lane]) });
    }
  }
  return all;
}
/** The band behind the tune. `beat` counts from the start, in halves. */
export function band(half: number): { kick?: boolean; clap?: boolean; hat?: boolean; bass?: number } {
  const beat = half / 2, bar = Math.floor((beat - LEAD) / 4), chord = ((bar % 4) + 4) % 4, whole = half % 2 === 0;
  if (beat >= LEAD + BARS * 4) return beat === LEAD + BARS * 4 ? { kick: true, clap: true, bass: hz(-24) } : {};
  if (beat < LEAD) return { hat: whole, clap: beat === LEAD - 1 };
  return { kick: whole, clap: whole && beat % 2 === 1, hat: !whole, ...(half % 8 !== 7 && { bass: hz(-24 + ROOTS[chord] + (half % 8 === 6 ? 7 : 0)) }) };
}

export type Judged = "neat" | "close" | "miss";
export type Dancer = { score: number; streak: number; hits: number; /** What became of each note so far. */ told: (Judged | undefined)[]; /** The last thing that happened, for the picture. */ last?: { lane: number; how: Judged; at: number } };
export const newDancer = (): Dancer => ({ score: 0, streak: 0, hits: 0, told: [] });

function judge(d: Dancer, all: Note[], i: number, how: Judged, at: number): Dancer {
  const told = [...d.told], streak = how === "miss" ? 0 : d.streak + 1;
  told[i] = how;
  return { told, streak, hits: d.hits + (how === "miss" ? 0 : 1), score: d.score + (how === "miss" ? 0 : (how === "neat" ? 3 : 2) * (streak >= HOT ? 2 : 1)), last: { lane: all[i].lane, how, at } };
}
/** A tap at time `t`. One that lands on nothing ends the run, so pressing everything all the time gets you nowhere. */
export function tapped(d: Dancer, all: Note[], lane: number, t: number): Dancer {
  let best = -1;
  all.forEach((n, i) => { if (n.lane === lane && !d.told[i] && Math.abs(n.t - t) <= CLOSE && (best < 0 || Math.abs(n.t - t) < Math.abs(all[best].t - t))) best = i; });
  if (best < 0) return { ...d, streak: 0 };
  return judge(d, all, best, Math.abs(all[best].t - t) <= NEAT ? "neat" : "close", t);
}
/** Notes that went by. */
export function passed(d: Dancer, all: Note[], t: number): Dancer {
  let now = d;
  for (let i = 0; i < all.length && all[i].t < t - CLOSE; i++) if (!now.told[i]) now = judge(now, all, i, "miss", t);
  return now;
}
/** Dances by itself. `quick`, 0 to 1, is how seldom it misses a step; some days are better than others. */
export function autoDance(roll: () => number, quick: number) {
  const form = quick * 0.5 + roll() * 0.8;
  return (d: Dancer, all: Note[], t: number): Dancer => {
    let now = d;
    for (let i = 0; i < all.length && all[i].t <= t; i++) if (!now.told[i]) now = judge(now, all, i, roll() > 0.72 + form * 0.14 ? "miss" : roll() < 0.35 + form * 0.25 ? "neat" : "close", all[i].t);
    return now;
  };
}
/** What the other phone hears about it. */
export type Danced = { t: number; score: number; streak: number; over?: boolean };
