/** Finding a team to follow. The ones we know by heart come up at once, with their real shirts, and SportScore has the rest. */
import { FACTS } from "../../../src/components/three/football/sports";
import { SLUGS } from "../../../src/components/three/football/slugs";
import { look, teamCalled } from "../../../src/components/three/football/teams";
import type { Sport } from "../../../src/components/three/football/sports";
import type { Suggestion } from "./native";

const MOST = 6;
/** The sports with scores we may show. The others keep their grounds, and wait for a feed: Sources.java has the same two. */
export const FOLLOWED: Sport[] = ["soccer", "basketball"];

/** Teams for what has been typed so far, by their own address at SportScore: looked up by name, Brighton is a club in Australia. */
export const ours = (q: string): Suggestion[] => look(q, 60).filter((p) => FOLLOWED.includes(p.sports[0])).slice(0, MOST).map((p) => ({ value: SLUGS[p.value] ?? p.id, label: p.name, detail: p.detail, sport: p.sports[0] }));
export function withOthers(known: Suggestion[], found: Suggestion[]): Suggestion[] {
  const others = found.filter((f) => f.sport && !teamCalled(f.label, f.sport)).map((f) => ({ ...f, detail: [FACTS[f.sport!].name, f.detail].filter(Boolean).join(" · ") }));
  return [...known, ...others].slice(0, MOST);
}
