/** What the picture needs to know, whether it is the living scene (PalScene.tsx) or the filmed one used to show the idea. */
import type { RefObject } from "react";
import type { Level, What } from "./pal";

/** Something just done, for it to act out. `n` goes up each time. */
export type Moment = { n: number; what: What | "tale" | "ask"; ok: boolean };
export type StageProps = {
  fini: number; level: Level; moment: Moment | null; night: boolean;
  /** Gets --head and --headx, where the speech bubble goes. */
  frame: RefObject<HTMLElement>;
};
