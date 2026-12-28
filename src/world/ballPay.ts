/** What a game of ball paid, or why it paid nothing. Said at the end of every game, on fini.boo and in the app. */
import { BALL_HITS, BALL_STARS, BALLS_A_DAY, dayOf, type Home } from "./home";

export const ballsLeft = (h: Home, at = Date.now()) => (h.today.day === dayOf(at) ? Math.max(0, BALLS_A_DAY - h.today.balls) : BALLS_A_DAY);

/** `stars` is all this game earned, a daily job included, and `left` how many more games pay today. */
export function ballPay({ mine = true, hits, stars, left }: { mine?: boolean; hits: number; stars: number; left: number }): string {
  if (!mine) return "No Stars, because this Finiboo isn't yours.";
  const more = left ? `${left} more ${left === 1 ? "game pays" : "games pay"} today.` : "That's all the Stars for ball until tomorrow.";
  if (stars) return `+${stars} Stars${stars > BALL_STARS ? ", with a job done" : ""}. ${more}`;
  if (!left) return "No more Stars for ball today. It pays again tomorrow.";
  return hits < BALL_HITS ? `No Stars yet. Hit it ${BALL_HITS} times to earn ${BALL_STARS}.` : "No Stars this time.";
}
