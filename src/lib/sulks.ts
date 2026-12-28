/** How someone looks after losing: sorry for themselves, or already planning the next go. Never happy about it. */
import EXPRESSIONS from "../../public/face/expressions.json";
import type { FaceExpression } from "./finiFaceMood";

export const face = (eyes: string, mouth: string, brows: string): FaceExpression => ({ eyes: EXPRESSIONS.eyes.indexOf(eyes), mouth: EXPRESSIONS.mouth.indexOf(mouth), brows: EXPRESSIONS.brows.indexOf(brows) });

export type Sulk = { clip: string; face: FaceExpression };
/** One each for a row of three: a sulk, a huff with a tapping foot, and a sniffle. */
export const SULKS: Sulk[] = [
  { clip: "fin_mope", face: face("sad", "frown", "worried") },
  { clip: "fin_custom_fedup", face: face("own", "flat", "angry") },
  { clip: "fin_supersad_idle", face: face("sad", "wavy", "worried") },
];
/** Setting off for another go. */
export const DETERMINED = SULKS[1].face;
/** Neither won nor lost. */
export const SO_SO = face("own", "flat", "none");

/** How long a lost battle stays on their mind at home, if nobody cheers them up. */
const SULK_MS = 2 * 60 * 60 * 1000;
type Battle = { at: number; outcome: "you" | "them" | "draw"; ids: number[] };
/** `cheered`: when they last had a treat or a cuddle. */
export function isSulking(id: number, history: readonly Battle[] | undefined, cheered: number | undefined, now = Date.now()): boolean {
  const last = history?.find((b) => b.ids.includes(id));
  return last?.outcome === "them" && now - last.at < SULK_MS && !(cheered && cheered >= last.at);
}
