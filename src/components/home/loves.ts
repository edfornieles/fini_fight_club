/** The first question: what do you love? Six answers, some with one more press to say which. The full ring of links is at /meet?link=.
 *  ed, 28 Dec 2026, on an animal counted by Wikipedia: "it's not live data. How can it be sad and happy". So an answer belongs here only
 *  if it is live and has better and worse days of its own. */
import type { MoodLink } from "../../state/moodLinkStore";
import { SOULS, type Soul } from "../soul/souls";

export type Love = {
  id: string; label: string; /** What the Finiboo says when it hears. */ says: string;
  /** No second question. */ link?: MoodLink;
  /** Which one, as on the ring, and what kind of link the answer makes. */ sourceId?: string; ask?: NonNullable<Soul["ask"]>;
};
const ring = (id: string) => SOULS.find((s) => s.id === id);

/** The city their clock is set to, as a first guess. They can always say another. */
export function clockTown(zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ""): string {
  const at = zone.split("/");
  return at.length > 1 && at[0] !== "Etc" ? at[at.length - 1].replace(/_/g, " ") : "";
}

/** Teams to press at once: the big leagues of where their clock is. Any other can be typed. */
const HERE = ["Arsenal", "Liverpool", "Manchester City", "Barcelona", "Los Angeles Lakers"], NORTH_AMERICA = ["Los Angeles Lakers", "Kansas City Chiefs", "New York Yankees", "Toronto Maple Leafs", "Inter Miami"];
const teamsFor = (zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "") => (/^America\/(New_York|Detroit|Chicago|Denver|Phoenix|Boise|Los_Angeles|Anchorage|Toronto|Winnipeg|Edmonton|Vancouver|Halifax|Regina|St_Johns|Indiana|Kentucky)/.test(zone) ? NORTH_AMERICA : HERE);

export function loves(zone?: string): Love[] {
  const team = ring("sports")?.ask, sky = ring("weather")?.ask, firm = ring("company")?.ask, sea = ring("sea")?.ask, near = clockTown(zone), all: Love[] = [];
  if (team) all.push({ id: "team", label: "A team", says: "Do I get a scarf?", sourceId: "sports", ask: { ...team, popular: teamsFor(zone).map((t) => ({ label: t, config: { team: t } })) } });
  if (sky) all.push({ id: "sky", label: "The weather", says: "Will I get wet? I don't mind.", sourceId: "weather", ask: { ...sky, question: "Whose sky?", popular: [...(near ? [sky.popular.find((c) => c.label === near) ?? { label: near, config: { city: near } }] : []), ...sky.popular.filter((c) => c.label !== near)].slice(0, 6) } });
  if (firm) all.push({ id: "brand", label: "A brand", says: "I'll feel its price go up and down.", sourceId: "company", ask: { ...firm, question: "Which brand?", hint: "Any company with shares", popular: ["Nintendo", "Roblox", "Nike", "Disney", "Spotify", "Apple"].flatMap((n) => firm.popular.filter((c) => c.label === n)) } });
  if (sea) all.push({ id: "sea", label: "The sea", says: "Can I swim? Can you?", sourceId: "sea", ask: sea });
  if (ring("station")) all.push({ id: "station", label: "Space station", says: "Who's driving?", link: { sourceId: "station", config: {} } });
  if (ring("lights")) all.push({ id: "lights", label: "Northern lights", says: "Will it tickle?", link: { sourceId: "lights", config: {} } });
  return all;
}
