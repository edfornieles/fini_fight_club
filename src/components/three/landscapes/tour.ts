/** A cup is a journey: every battle is somewhere else, in an order of its own. It has nothing to do with where anybody lives. */
import { createRng } from "../../../game/rng";
import { LANDS, type LandName, SHOWN } from "./scenes";

const NAMED = LANDS.slice(4), QUIET = LANDS.slice(0, 4);
/** Where a battle is, or null for the meadow while no place is ready to be seen. */
export function stop(tour: number, round: number, shown: readonly LandName[] = SHOWN): LandName | null {
  const rng = createRng(tour ^ 0x70c4), mixed = <T,>(of: readonly T[]) => { const a = [...of]; for (let i = a.length - 1; i > 0; i--) { const j = rng.int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const cities = mixed(NAMED), quiet = mixed(QUIET);
  // Cities people know, with somewhere quieter every third time.
  const way = [cities[0], cities[1], quiet[0], cities[2], cities[3], quiet[1], cities[4], cities[5], quiet[2], quiet[3]].filter((l) => shown.includes(l));
  return way.length ? way[(Math.max(1, round) - 1) % way.length] : null;
}
