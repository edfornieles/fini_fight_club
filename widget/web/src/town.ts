/** What changes when the place behind a Fini is a city: it hides from the rain under a newspaper, not a leaf, and says so. */
import { isCity, type LandName } from "../../../src/components/three/landscapes/scenes";
import { townOf } from "./light";
import type { Link } from "./native";
import { paintedLand } from "./painted";
import { townsOf } from "./places";

type Land = LandName | null | undefined;
export const poseIn = (pose: string, land: Land) => (pose === "rain" && isCity(land) ? "paper" : pose);
export const sayIn = (say: string, land: Land) => (isCity(land) ? say.replace(/\ba (big )?leaf\b/g, "a $1newspaper") : say);
/** One of the places it watches is a city, so it needs its picture taken with the newspaper too. */
export const goesToTown = (link: Link) => [townOf(link), ...townsOf(link).map((t) => townOf({ ...link, config: { ...link.config, ...t } }))].some((spot) => isCity(paintedLand(spot)));
