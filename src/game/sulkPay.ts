/** What a round of The Big Sulk pays. A win pays what second place in a race does and a loss what coming last does, more at sunset and at
 *  night, and it counts as one of the day's five full-pay games. One round costs one energy, like a race. */
import { shareOf } from "./fullPay";
import { prizes } from "./rally/career";

/** Off for now. While it's off the game is only for fun: no Stars, no energy, and no word about either. */
export const SULK_PAYS = false;
export type SulkRound = { won: boolean; /** 0 day, 1 sunset, 2 night */ sky: number; /** Everyone pressed in time. */ together: boolean; fini: number };
export const TOGETHER = 10;
const SKY = [1, 1.25, 1.5];
export const sulkPay = ({ won, sky, together }: Omit<SulkRound, "fini">, share = 1) =>
  shareOf((won ? Math.round(prizes[1] * (SKY[sky] ?? 1)) : prizes[4]) + (together ? TOGETHER : 0), share);
