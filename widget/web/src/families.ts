/** Family names, colours and rarity, all borrowed from the main game so the two never disagree. */
import { CUTE_FAMILY } from "../../../src/lib/familyTheme";
import { rarityForFini } from "../../../src/lib/packRarity";
import type { Fini } from "../../../src/game/run/roster";

export const FAMILY = CUTE_FAMILY;
export const rarity = (f: Pick<Fini, "tier">) => rarityForFini(f);
