/** The painted city a Finiboo stands in on the website, when it watches the weather of one.
 *
 *  REPLACE THE PAINTINGS BEFORE ANYTHING IS SOLD on the website or in the app. They were made on ElevenLabs' free
 *  plan, which allows no commercial use at all, asks for the credit below, and doesn't change its mind if you pay
 *  later. To swap one, put new layers in components/three/landscapes/pictures/<city>. To take one away, take its name
 *  out of PAINTED: its Finiboos are back in the meadow. */
import { cityAt } from "../components/three/landscapes/named";
import type { LandName } from "../components/three/landscapes/scenes";
import type { Spot } from "./dayparts";

const PAINTED: Partial<Record<LandName, string>> = { london: "London", "new-york": "New York", shanghai: "Shanghai", berlin: "Berlin" };

/** Only for whoever the Finiboo belongs to: it says something about where they live. So `mine` has to be asked every time. */
export function homeTown(mine: boolean, linked: { sourceId: string | null; spot: Spot | null }): LandName | null {
  const city = mine && linked.sourceId === "weather" && linked.spot ? cityAt(linked.spot) : null;
  return city && PAINTED[city] ? city : null;
}
export const creditFor = (town: LandName) => `${PAINTED[town]} painted with elevenlabs.io`;
