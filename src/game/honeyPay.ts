/** What Honey Trap pays. Its games last under a minute, so each pays less than a race, and each counts as one of the day's five full-pay games.
 *  The end of the story pays once for each account. */
import { shareOf } from "./fullPay";

export type HoneyRound = { game: string; won: boolean };
export const HONEY_WIN = 40, HONEY_LOSS = 10, HONEY_STORY = 250;
export const honeyPay = (won: boolean, share = 1) => shareOf(won ? HONEY_WIN : HONEY_LOSS, share);

/** The first year with no part of it before they're 16, or null if they're 16 now. The month they turn 16 counts as not yet, because we never ask the day. */
export function askAgainIn(month: number, year: number, now = new Date()): number | null {
  const months = (now.getFullYear() - year) * 12 + now.getMonth() + 1 - month;
  return months > 16 * 12 ? null : year + 17;
}
