/** Finding a team to follow. The ones we know by heart come up at once, with their real shirts, and TheSportsDB has the rest. */
import { FACTS, type Sport } from "../../../src/components/three/football/sports";
import { askFor, look, teamCalled } from "../../../src/components/three/football/teams";
import type { Suggestion } from "./native";

type Ask = (q: string) => Promise<Suggestion[]>;
const MOST = 6;

/** Teams for what has been typed so far. One of ours has no number yet: `settle` finds it once it is picked. */
export const ours = (q: string): Suggestion[] => look(q, MOST).map((p) => ({ value: "", label: p.name, detail: p.detail, sport: p.sports[0], find: p.value }));
export function withOthers(known: Suggestion[], found: Suggestion[]): Suggestion[] {
  const others = found.filter((f) => f.sport && !teamCalled(f.label, f.sport)).map((f) => ({ ...f, detail: [FACTS[f.sport!].name, f.detail].filter(Boolean).join(" · ") }));
  return [...known, ...others].slice(0, MOST);
}

/** The one that is meant, among what TheSportsDB found: the right sport, then the right name. */
export function settled(picked: Suggestion, found: Suggestion[]): Suggestion | null {
  const sport = picked.sport as Sport, team = teamCalled(picked.label, sport), names = found.filter((f) => f.sport === sport);
  const it = names.find((f) => teamCalled(f.label, sport) === team && team) ?? null;
  return it && { ...it, label: picked.label, sport };
}
/** A team with its number, or null when TheSportsDB doesn't have it. */
export async function settle(picked: Suggestion, ask: Ask): Promise<Suggestion | null> {
  if (picked.value) return picked;
  const { q } = askFor(picked.find ?? picked.label), known = teamCalled(picked.label, picked.sport);
  for (const name of new Set([q, picked.label, ...(known?.also ?? [])])) {
    const it = settled(picked, await ask(name));
    if (it) return it;
  }
  return null;
}
