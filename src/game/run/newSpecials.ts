/** New specials, made after the original 10,000, so their numbers start above them. Each can be had for one month and
 *  is kept for good. Not in `roster`, so no pack, page or swap knows them until their month is set and ed has said yes.
 *  How one is made: scripts/new-fini/README.md */
import { fini, firstThirty, skill, type Fini } from "./roster";

function special(family: Fini["family"], tokenId: number, tier: number, name: string): Fini {
  const f = fini(family, "Specials", tokenId, tier, name, "");
  return { ...f, only: "One month only", ability: firstThirty.find((x) => skill(x) === skill(f))!.ability };
}
export const newSpecials: Fini[] = [special("DOGE", 11818, 5, "Karl Marx")];
