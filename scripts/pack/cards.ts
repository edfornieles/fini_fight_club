/** Writes pack/kit/finiboos.json from the site's own roster and cards: npx vite-node scripts/pack/cards.ts
 *  FIRST is who comes with the pack itself. Everyone else's model is in the two bigger downloads. */
import { writeFileSync } from "node:fs";
import { roster } from "../../src/game/run/roster";
import { familyLabel } from "../../src/lib/familyTheme";
import { rarityForFini } from "../../src/lib/packRarity";
import { ELEMENTS, elementsOf, powersOf, statsOf, wordsAbout } from "../../src/world/cards";

const OUT = new Set([121]); // Bongo carries a smoking pipe
const FIRST = new Set(roster.slice(0, 30).map((f) => f.tokenId).filter((id) => id !== 1020)); // Cocoa's own skin is broken; its mended model is in the bigger downloads
const line = (f: (typeof roster)[number]) => {
  const id = f.tokenId, rarity = rarityForFini(f).id;
  return JSON.stringify({
    id, name: f.name, clan: f.clan, family: familyLabel(f.family), rarity, elements: elementsOf(f), stats: statsOf(f, rarity),
    powers: powersOf(f, rarity).map(({ name, words }) => ({ name, words })), words: wordsAbout(f), picture: `pictures/${id}.webp`,
    ...(!OUT.has(id) && { model: `characters/${id}.glb`, small: `characters-small/${id}.glb`, ...(FIRST.has(id) && { first: true }) }),
  });
};
writeFileSync("pack/kit/finiboos.json", `{\n"elements": ${JSON.stringify(ELEMENTS)},\n"finiboos": [\n${roster.map(line).join(",\n")}\n]\n}\n`);
console.log(roster.length, "cards,", roster.filter((f) => !OUT.has(f.tokenId)).length, "with a model");
