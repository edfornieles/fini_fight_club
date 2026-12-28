/** What a Finiboo says first when something has happened since it last opened its mouth: a race, a battle, someone new in
 *  the house, a new episode. Pure; HomeChat gathers what it needs. The words are in world/reactions.ts. */
import type { BattleLog, RaceLog } from "../state/dojoStore";
import { feelingFor } from "../world/household";
import { saysOn, type Happening } from "../world/reactions";
import type { VoiceId } from "../world/voices";
import type { Rival } from "./rivals";

export type Lately = {
  tokenId: number; voice: VoiceId; nth: number;
  /** When it last opened with something. */ since: number;
  nameOf: (id: number) => string;
  history: readonly BattleLog[]; races: readonly RaceLog[]; rival: Rival | null;
  newcomer: { id: number; at: number } | null; episode: { id: string; out: string } | null;
};
/** Null when there's nothing to react to. `news`: it has just happened, so it goes before anything else. */
export function firstWords({ tokenId, voice, nth, since, nameOf, history, races, rival, newcomer, episode }: Lately): { words: string; news: boolean } | null {
  const said = (what: Happening, id?: number) => ({ words: saysOn(what, voice, id === undefined ? "" : nameOf(id)), news: true });
  const battle = history.find((b) => b.ids.includes(tokenId)), race = races.find((r) => r.fini === tokenId);
  const came = newcomer && newcomer.at > since ? { at: newcomer.at, say: () => said(feelingFor(tokenId, newcomer.id), newcomer.id) } : null;
  const fought = battle && battle.at > since && battle.by?.[tokenId] && battle.outcome !== "draw" ? { at: battle.at, say: () => said(battle.outcome === "you" ? "won" : "lost", battle.by![tokenId]) } : null;
  const raced = race && race.at > since && race.by ? { at: race.at, say: () => said(race.place === 1 ? "won" : "lost", race.by) } : null;
  const latest = [came, fought, raced].filter((x) => x !== null && x !== undefined).sort((a, b) => b.at - a.at)[0];
  if (latest) return latest.say();
  if (episode && Date.parse(episode.out) > since) return said("episode");
  // Every third time, whoever it still has a score to settle with.
  return rival && !rival.settled && nth % 3 === 1 ? { ...said("still", rival.id), news: false } : null;
}
