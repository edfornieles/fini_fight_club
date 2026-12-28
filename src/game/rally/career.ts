import type { Track } from "./course";
import { shareOf } from "../fullPay";
import { award, type Race, type RecordBook } from "./race";
export { cups } from "./course";
export const paints = [
  { name: "Cherry", hex: "#fb2441", unlock: 0 },
  { name: "Sea glass", hex: "#00bfb5", unlock: 1 },
  { name: "Blueberry", hex: "#7050f8", unlock: 3 },
  { name: "Honey gold", hex: "#ffa512", unlock: 6 },
  { name: "Rose petal", hex: "#fc72bd", unlock: 10 },
];
/**
 * Rally economy, in the same ⭐ Stars and ⚡ energy as the rest of Fini.
 * - Entering a race with one of your own Finis costs RACE_ENERGY ⚡ (same pool as cups).
 *   A tired one has to rest or eat first. Borrowed drivers practise: records save, but no Stars or snacks.
 * - Base prize by place, scaled by difficulty as the cups are: a race pays about what a cup does, last what a lost cup does.
 * - The first five cups or races of a day pay in full, later ones a quarter (game/fullPay.ts). Firsts always pay in full.
 * - Each course and difficulty pays its first podium and first win once per player, whoever drives, so a
 *   new Finiboo is not a new pile of Stars.
 * - The same energy, gear, XP, closeness, daily jobs and weekly points as battles: see dojoStore.recordRace.
 * - Finishing last in Sunset/Moonlit leaves your Fini puffed out (-1 ⚡ more),
 *   mirroring a lost cup run. Meadow is always gentle.
 * For scale: a 3-card pack is 250 ⭐ and an Acorn Cup pays about 125 ⭐ on average, won or lost.
 */
export const prizes = [150, 100, 70, 45, 30];
export const purse = [1, 1.6, 2.5];
export const RACE_ENERGY = 1;
export const BONUS = { firstPodium: 25, firstWin: 60, personalBest: 10, ghost: 5 } as const;
export const placePrize = (place: number, cup: number) => Math.round(prizes[place - 1] * (purse[cup] ?? 1));
export const puffedOut = (place: number, cup: number) => place === 5 && cup > 0;
export type Payline = { label: string; stars: number; /** Paid only once ever, so always in full. */ first?: true };
export function payout(
  place: number,
  cup: number,
  flags: { firstPodium?: boolean; firstWin?: boolean; personalBest?: boolean; ghostBeaten?: boolean },
) {
  const lines: Payline[] = [{ label: ["", "1st", "2nd", "3rd", "4th", "5th"][place] + " place", stars: placePrize(place, cup) }];
  if (flags.firstWin) lines.push({ label: "First cup win", stars: BONUS.firstWin, first: true });
  else if (flags.firstPodium) lines.push({ label: "First podium", stars: BONUS.firstPodium, first: true });
  if (flags.personalBest) lines.push({ label: "New cup record", stars: BONUS.personalBest });
  if (flags.ghostBeaten) lines.push({ label: "Beat your ghost", stars: BONUS.ghost });
  const snack = place === 1 ? ("acorn" as const) : place <= 3 ? ("berry" as const) : null;
  return { lines, total: lines.reduce((n, l) => n + l.stars, 0), snack, tired: puffedOut(place, cup) };
}
/** What a race pays when it isn't one of the day's first few. */
export const racePay = (lines: Payline[], share: number) => {
  const sum = (some: Payline[]) => some.reduce((n, l) => n + l.stars, 0);
  return sum(lines.filter((l) => l.first)) + shareOf(sum(lines.filter((l) => !l.first)), share);
};
export type Trace = number[][]; // time, metres, lane, height
export type CupResult = { time: number; place: number; trace: Trace; seed: number };
export type Career = RecordBook & {
  cups?: Record<number, CupResult>;
  paint?: number;
  tracks?: Partial<Record<Track, RecordBook>>;
  /** The race just run, win or lose, so its driver can talk about it. */
  last?: { at: number; track: Track; cup: number; place: number; time: number };
};
export const cupSlot = (track: Track, cup: number) => (track === "wood" ? cup : track === "cove" ? cup + 3 : cup + 6);
export function trackBook(book: Career | null, track: Track) {
  return book?.tracks?.[track] ?? (!book?.tracks && track === "wood" ? book : null);
}
export function settle(old: Career | null, r: Race, trace: Trace, paint: number, ghostTime = 0, team: Career[] = []) {
  if (!r.finished || !r.cars[0].finishTime) throw new Error("Finish the race first");
  const slot = cupSlot(r.track, r.cup);
  const previous = old?.cups?.[slot];
  const best = !previous || r.elapsed < previous.time;
  /** The best place any of the player's drivers has had here. */
  const done = Math.min(...[old, ...team].map((b) => b?.cups?.[slot]?.place ?? 5));
  const firstPodium = r.place <= 3 && done > 3;
  const firstWin = r.place === 1 && done > 1;
  const result = {
    place: Math.min(previous?.place ?? 5, r.place),
    time: best ? r.elapsed : previous.time,
    trace: best ? trace : previous.trace,
    seed: best ? r.seed : previous.seed,
  };
  const tracks = { ...old?.tracks };
  if (old && !old.tracks) tracks.wood = { best: old.best, place: old.place, races: old.races, wins: old.wins, board: old.board };
  tracks[r.track] = award(trackBook(old, r.track), r);
  const book: Career = { ...award(old, r), paint, tracks, cups: { ...old?.cups, [slot]: result }, last: { at: Date.now(), track: r.track, cup: r.cup, place: r.place, time: r.elapsed } };
  const pay = payout(r.place, r.cup, {
    firstPodium,
    firstWin,
    personalBest: best && !!previous,
    ghostBeaten: ghostTime > 0 && r.elapsed < ghostTime,
  });
  return { book, best, firstPodium, firstWin, pay, amount: pay.total };
}
export function ghostAt(trace: Trace, t: number) {
  if (!trace.length || t > trace[trace.length - 1][0]) return null;
  let lo = 0,
    hi = trace.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (trace[m][0] > t) hi = m;
    else lo = m;
  }
  const a = trace[lo],
    b = trace[hi],
    f = (t - a[0]) / (b[0] - a[0] || 1);
  return {
    distance: a[1] + (b[1] - a[1]) * f,
    lane: a[2] + (b[2] - a[2]) * f,
    height: a[3] + (b[3] - a[3]) * f,
  };
}
