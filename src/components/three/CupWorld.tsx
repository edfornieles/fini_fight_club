/** Every cup has a place of its own. */
import type { Tier } from "../../game/dojo/ladder";
import type { DayPart } from "../../lib/dayparts";
import { AcornWood } from "./AcornWood";
import { SplashBay } from "./SplashBay";
import { Voltara } from "./Voltara";

export function CupWorld({ tier, phase, light }: { tier: Tier; phase: DayPart; light?: boolean }) {
  if (tier === "sunset") return <SplashBay phase={phase} />;
  if (tier === "moonlit") return <Voltara phase={phase} />;
  return <AcornWood phase={phase} light={light} />;
}
