/** Every cup has a place of its own, and so has Medusa. */
import { lazy } from "react";
import type { Tier } from "../../game/dojo/ladder";
import type { DayPart } from "../../lib/dayparts";
import { AcornWood } from "./AcornWood";
import { SplashBay } from "./SplashBay";
import { Voltara } from "./Voltara";

const MarbleTemple = lazy(() => import("./MarbleTemple"));
export type World = Tier | "temple";

export function CupWorld({ tier, phase, light }: { tier: World; phase: DayPart; light?: boolean }) {
  if (tier === "temple") return <MarbleTemple phase={phase} />;
  if (tier === "sunset") return <SplashBay phase={phase} />;
  if (tier === "moonlit") return <Voltara phase={phase} />;
  return <AcornWood phase={phase} light={light} />;
}
