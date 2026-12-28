/** What the ones at the back stand on, so nobody is hidden behind the ones in front. */
import type { DayPart } from "../../lib/dayparts";
import { type Growth, Growing } from "../three/Growing";
import { MagicStump } from "../three/MagicStump";
import { paintTint } from "../three/PaintedMeadow";

type Place = { x: number; z: number; h: number; /** Whose turn it is to grow. */ i: number };
export default function StandingStumps({ growth, at, phase }: { growth: Growth; at: Place[]; phase: DayPart }) {
  return (
    <>
      {at.map(({ x, z, h, i }) => (
        <Growing key={x} growth={growth} i={i} at={[x, z]} h={h} r={0.6} colour="#ffc653" twist={2.4}>
          <MagicStump growth={growth} i={i} r={0.6} h={h} tint={paintTint(phase)} phase={phase} />
        </Growing>
      ))}
    </>
  );
}
