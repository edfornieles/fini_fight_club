/** Three sawn oak trunks for your three to stand on. */
import { Stump } from "../three/AcornWood";
import { STUMPS } from "./stage";

export default function Stumps({ tint }: { tint?: string }) {
  return <>{STUMPS.map((s) => <Stump key={s.x} at={[s.x, s.z]} r={0.66} h={s.h} tint={tint} />)}</>;
}
