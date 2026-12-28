/** What your three pose on. It grows out of the ground under them: oak stumps in the wood, sand towers on the beach,
 *  charged pads in the city. */
import type { Tier } from "../../game/dojo/ladder";
import type { DayPart } from "../../lib/dayparts";
import { woodTint } from "../three/AcornWood";
import { type Growth, Growing } from "../three/Growing";
import { MagicStump } from "../three/MagicStump";
import { paintTint } from "../three/PaintedMeadow";
import { SandTower } from "../three/SplashBay";
import { Pad } from "../three/Voltara";
import { PODIUM } from "./stage";

const NEON = ["#5ff0ff", "#ffe45c", "#ff7ae0"];
const HERE: [number, number] = [0, 0];

export default function Podium({ tier, phase, growth }: { tier: Tier; phase: DayPart; growth: Growth }) {
  return (
    <>
      {PODIUM.map((s, i) => {
        const place = { growth, i, at: [s.x, s.z] as [number, number], h: s.h };
        if (tier === "sunset") return <Growing key={`s${i}`} {...place} r={0.7} colour="#ffd98a" twist={1.6}><SandTower at={HERE} r={0.64} h={s.h} tint={paintTint(phase)} /></Growing>;
        if (tier === "moonlit") return <Growing key={`m${i}`} {...place} r={0.7} colour={NEON[i]}><Pad at={HERE} r={0.64} h={s.h} colour={NEON[i]} /></Growing>;
        return <Growing key={`a${i}`} {...place} r={0.66} colour="#ffc653" twist={2.4}><MagicStump growth={growth} i={i} r={0.66} h={s.h} tint={woodTint(phase)} phase={phase} /></Growing>;
      })}
    </>
  );
}
