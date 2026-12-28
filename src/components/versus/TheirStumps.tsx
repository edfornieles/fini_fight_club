/** The friend's three rise up behind yours, on taller trunks, the moment they arrive. */
import type { DayPart } from "../../lib/dayparts";
import type { Standing } from "../home/HomeScene";
import { woodTint } from "../three/AcornWood";
import { type Growth, Growing } from "../three/Growing";
import { MagicStump } from "../three/MagicStump";

const PLACES = [{ x: -1.75, h: 2.55 }, { x: 0, h: 2.95 }, { x: 1.75, h: 2.55 }];
const BACK = -2.6;

export const onStumps = (ids: number[], growth: Growth, clips?: string[][]): Standing[] =>
  ids.map((tokenId, i) => ({ key: `their-${tokenId}`, tokenId, x: PLACES[i].x, y: PLACES[i].h, z: BACK, lift: () => growth.lift(i), turn: (1 - i) * 0.16, clips: clips?.[i] }));

export default function TheirStumps({ growth, phase }: { growth: Growth; phase: DayPart }) {
  return (
    <>
      {PLACES.map(({ x, h }, i) => (
        <Growing key={i} growth={growth} i={i} at={[x, BACK]} h={h} r={0.66} colour="#b48cff" twist={2.4}>
          <MagicStump growth={growth} i={i} r={0.66} h={h} tint={woodTint(phase)} phase={phase} />
        </Growing>
      ))}
    </>
  );
}
