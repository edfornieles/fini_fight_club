/** Finiboos born with a link that can never be changed. Jenboo feels how computer chip shares are doing as a group, never one company.
 *  Aliboo feels the very same thing upside down. The reading is `chips` in lib/moreSources.ts. */
import type { MoodLink } from "../state/moodLinkStore";

const FIXED: Readonly<Record<string, MoodLink>> = {
  11820: { sourceId: "chips", config: { way: "down" } },
  11821: { sourceId: "chips", config: { way: "up" } },
};
export const fixedLink = (tokenId: string | number): MoodLink | null => FIXED[String(tokenId)] ?? null;
