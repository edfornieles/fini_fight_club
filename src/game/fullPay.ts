/** The first five cups or races of a day pay in full, later ones a quarter, so coming back tomorrow beats playing on tonight.
 *  Daily gifts, jobs, snacks, gear, experience and weekly points aren't touched. */
import { dayOf } from "../world/home";

export const FULL_A_DAY = 5;
export const LATER = 1 / 4;
export type GamesPaid = { day: string; used: number };

export const fullLeft = (g: GamesPaid | undefined, at = Date.now()) => (g?.day === dayOf(at) ? Math.max(0, FULL_A_DAY - g.used) : FULL_A_DAY);
/** What the next game pays, as a share of the full amount. */
export const nextShare = (g: GamesPaid | undefined, at = Date.now()) => (fullLeft(g, at) ? 1 : LATER);
/** One more game today. */
export const countGame = (g: GamesPaid | undefined, at = Date.now()): GamesPaid => ({ day: dayOf(at), used: (g?.day === dayOf(at) ? g.used : 0) + 1 });
export const shareOf = (stars: number, share = 1) => (stars > 0 ? Math.max(1, Math.round(stars * share)) : 0);

/** Said after a game that paid less, so nobody wonders where the rest went. */
export const LESS_WORDS = "A quarter of the Stars, after your first five games today";

/** Said before a game. */
export const payWords = (left: number) => (left ? `Full Stars for ${left} more ${left === 1 ? "game" : "games"} today` : "A quarter of the Stars until tomorrow");
