/** What the light is doing where a Fini lives. */
import type { DayPhase } from "../../../src/lib/daylight";
import { type DayPart, guessSpot, partAt, type Spot } from "../../../src/lib/dayparts";
import type { Link } from "./native";

export const townOf = (l?: Link): Spot | null => {
  const [lat, lng] = l?.source === "weather" ? (l.config.value ?? "").split(",").map(Number) : [];
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
};
/** Its own town if it has one, or the town another of your Finis watches, or a guess from the phone's clock. It never asks where you are. */
export function lightAt(now: Date, link: Link | undefined, all: Record<string, Link>): DayPart {
  let spot = townOf(link);
  for (const l of Object.values(all)) spot ??= townOf(l);
  return partAt(now, spot ?? guessSpot(now));
}

/** Which of the three painted backgrounds suits it, for the widget (Sun.java says the same). */
export const PAINTING: Record<DayPart, DayPhase> = { first: "dusk", morning: "day", day: "day", golden: "dusk", dusk: "dusk", evening: "night", night: "night" };
