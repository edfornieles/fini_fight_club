/** The painted city a town has, if it may be seen here. The samples are for judging, so only the simulated phone (scripts/laptop.mjs) and the dev server show them. */
import { SAMPLES, SHOWN } from "../../../src/components/three/landscapes/scenes";
import { homeLand } from "../../../src/components/three/landscapes/whereabouts";
import type { Spot } from "../../../src/lib/dayparts";

declare const __DESK__: boolean;
export const paintedLand = (town: Spot | null) => homeLand(town, __DESK__ || import.meta.env.DEV ? SAMPLES : SHOWN);
