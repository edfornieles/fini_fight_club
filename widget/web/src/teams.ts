/** Finding a team to follow. The ones we know by heart come up at once, with their real shirts, and TheSportsDB has the rest. */
import { FACTS } from "../../../src/components/three/football/sports";
import { look, teamCalled } from "../../../src/components/three/football/teams";
import type { Suggestion } from "./native";

const MOST = 6;

/** Teams for what has been typed so far. */
export const ours = (q: string): Suggestion[] => look(q, MOST).map((p) => ({ value: p.id, label: p.name, detail: p.detail, sport: p.sports[0] }));
export function withOthers(known: Suggestion[], found: Suggestion[]): Suggestion[] {
  const others = found.filter((f) => f.sport && !teamCalled(f.label, f.sport)).map((f) => ({ ...f, detail: [FACTS[f.sport!].name, f.detail].filter(Boolean).join(" · ") }));
  return [...known, ...others].slice(0, MOST);
}
