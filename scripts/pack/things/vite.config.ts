/** The site's own dev server, with the private parts of its scenes opened up so that make.mjs can take the things out of them. */
import { defineConfig, mergeConfig, type Plugin } from "vite";
import site from "../../../vite.config";

const PRIVATE: Record<string, string> = {
  "rally/TrackMagic": "Roller", "rally/Valley": "Mill, Balloon, Gate", "rally/CoralCove": "Sailboat", "rally/SunDrop": "body as starBody",
  "rally/StarlightLoop": "Planet, StartArch, Hoops, Gems, Asteroids, paintPlanet, paintMoon, paintRing, ringGeometry, paintWorld",
  "three/FiniProps": "ChristmasTree, GiftBox, Balloon as PartyBalloon", "three/JapaneseDojoRoom": "ChochinLantern, PracticeRack, SakuraVase",
  "three/LeagueWorld3D": "GoldenAcorn, GoldenShell, BigStar, Toadstool, Coral, Isle, Stump, Reef", "three/SplashBay": "GreatClam, Castle, Things",
  "three/AcornWood": "GreatAcorn", "three/Voltara": "Crystals, Lamps", "three/football/Field": "Bat", "soul/Things": "Flower, Coin, Station, Anything",
};
const open: Plugin = {
  name: "open-the-scenes", enforce: "pre",
  transform(code, id) {
    const found = Object.entries(PRIVATE).find(([file]) => id.split("?")[0].match(new RegExp(`src/components/${file}\\.tsx?$`)));
    return found && `${code}\nexport { ${found[1]} };\n`;
  },
};
export default defineConfig((env) => mergeConfig((site as (e: typeof env) => object)(env), { plugins: [open], server: { hmr: false } }));
