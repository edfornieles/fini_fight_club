/** Which place each link lives in. */
export type PlaceName = "meadow" | "pitch" | "garden" | "den" | "party";
export const placeFor = (source: string): PlaceName =>
  source === "football" ? "pitch" : source === "company" || source === "coin" || source === "investments" ? "garden" : source === "steam" || source === "chess" ? "den" : source === "countdown" ? "party" : "meadow";
