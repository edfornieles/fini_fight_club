import type { Aim, Standing } from "../home/HomeScene";
import type { DayPart } from "../../lib/dayparts";
import type { Tier } from "../../game/dojo/ladder";

/** The hour each cup is played for. */
export const CUP_LIGHT: Record<Tier, DayPart> = { meadow: "golden", sunset: "dusk", moonlit: "night" };
/** A cup runs from daylight, through sunset, to a final under the stars. */
const HOURS: Record<Tier, [DayPart, DayPart, DayPart]> = { meadow: ["golden", "dusk", "evening"], sunset: ["day", "dusk", "night"], moonlit: ["dusk", "evening", "night"] };
export const roundLight = (tier: Tier = "meadow", round: number): DayPart => HOURS[tier][round - 1] ?? HOURS[tier][2];
/** What your three stand on when they pose, the middle one tallest. */
export const PODIUM = [{ x: -1.4, z: -0.2, h: 0.28 }, { x: 0, z: 0.3, h: 0.42 }, { x: 1.4, z: -0.2, h: 0.28 }];

/** Your three in a row, the middle one a step ahead. */
export const inARow = (ids: number[], clips?: string[][], podium = false): Standing[] =>
  ids.map((tokenId, i) => ({ tokenId, y: podium ? PODIUM[i].h : 0, x: (i - 1) * 1.4, z: i === 1 ? 0.3 : -0.2, turn: (1 - i) * 0.16, clips: clips?.[i] }));

/** Your three at the bottom, with room above them for whatever they are looking at. */
export const underSky = (narrow: boolean): Aim => (narrow ? { x: 0.5, y: 0.665, tall: 0.235, across: 4.3 } : { x: 0.5, y: 0.6, tall: 0.28, across: 8 });
