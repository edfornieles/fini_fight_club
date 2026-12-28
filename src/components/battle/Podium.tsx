/** What your three pose on: sawn oak in the wood, sand towers on the beach, charged pads in the city. */
import type { Tier } from "../../game/dojo/ladder";
import type { DayPart } from "../../lib/dayparts";
import { Stump, woodTint } from "../three/AcornWood";
import { paintTint } from "../three/PaintedMeadow";
import { SandTower } from "../three/SplashBay";
import { Pad } from "../three/Voltara";
import { PODIUM } from "./stage";

export default function Podium({ tier, phase }: { tier: Tier; phase: DayPart }) {
  return (
    <>
      {PODIUM.map((s, i) => {
        const at: [number, number] = [s.x, s.z];
        if (tier === "sunset") return <SandTower key={i} at={at} r={0.64} h={s.h} tint={paintTint(phase)} />;
        if (tier === "moonlit") return <Pad key={i} at={at} r={0.64} h={s.h} colour={["#5ff0ff", "#ffe45c", "#ff7ae0"][i]} />;
        return <Stump key={i} at={at} r={0.66} h={s.h} tint={woodTint(phase)} />;
      })}
    </>
  );
}
