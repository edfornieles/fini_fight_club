/** After a battle: the moment that decided it, and one plain line that says why. */
import { MOVES, SNACKS } from "./items";
import { whyStrong } from "./matchups";
import { teamUp } from "./teamups";
import type { DojoBattleResult, DojoFrame, DojoHit, DojoUnit } from "./types";

/** Being this much health behind is as good as level. */
const SLIGHT = 2;
type Side = "you" | "them";
const health = (units: DojoUnit[]) => units.reduce((n, u) => n + Math.max(0, u.hp), 0);
const other = (s: Side): Side => (s === "you" ? "them" : "you");

/** The biggest reason this beat went the winner's way. */
function why(f: DojoFrame, prev: DojoFrame, side: Side): string {
  const find = (s: Side, id?: number) => f[s].find((u) => u.tokenId === id);
  if (f.teamUp?.side === side) {
    const { front, back, id } = f.teamUp;
    return `${find(side, front)!.name} and ${find(side, back)!.name} teamed up: ${teamUp(id).name}.`;
  }
  const mine = f.hits.filter((h) => h.targetSide !== side && h.damage > 0);
  const saved = f.hits.filter((h) => h.targetSide === side && h.damage === 0);
  const out = (h: DojoHit) => find(other(side), h.targetId)!.hp <= 0 && prev[other(side)].find((u) => u.tokenId === h.targetId)!.hp > 0;
  const best = [...mine].sort((a, b) => b.damage - a.damage)[0];

  /** A big move is the player's doing, not the Finiboo's. */
  const boss = side === "you" ? "You" : "They";
  const block = saved.find((h) => h.big === "block");
  if (block) return `${boss} had ${block.target} block ${block.mega ? `${block.attacker}'s Mega` : "at the right moment"}.`;
  const all = mine.find((h) => h.big === "strike");
  if (all) return `${boss} told ${all.attacker} to give it everything. ${all.damage} on ${all.target}.`;
  const stopped = saved.find((h) => h.mega);
  if (stopped) return `${stopped.target} blocked ${stopped.attacker}'s Mega.`;
  const mega = mine.find((h) => h.mega);
  if (mega) return `${mega.attacker}'s Mega ${out(mega) ? "knocked out" : "caught"} ${mega.target}.`;
  const charm = f.uses?.find((x) => x.side === side && x.item === "lucky_charm" && x.worked);
  if (charm) return `${charm.name}'s Lucky Charm held on at 1 ♥.`;
  if (best?.multiplier > 1) {
    const reason = whyStrong(find(side, best.attackerId)!.family, find(other(side), best.targetId)!.family);
    return `${best.attacker} ${out(best) ? "knocked out" : "hit"} ${best.target}. ${reason}.`;
  }
  const ko = mine.find(out);
  if (ko) return `${ko.attacker} knocked out ${ko.target}.`;
  if (saved[0]) return `${saved[0].target} blocked ${saved[0].attacker}.`;
  const helped = f.uses?.find((x) => x.side === side && x.worked);
  if (!best && helped && helped.item !== "rule") return `${helped.name}'s ${{ ...SNACKS, ...MOVES }[helped.item].name} made the difference.`;
  return best ? `${best.attacker} hit ${best.target} for ${best.damage}.` : "It was close all the way.";
}

/** Where the winner went ahead for good, or their best moment if they led from the start. Nothing for a draw. */
export function turningPoint({ frames, outcome }: Pick<DojoBattleResult, "frames" | "outcome">): { at: number; line: string } | null {
  if (outcome === "draw" || frames.length < 2) return null;
  const lead = frames.map((f) => health(f[outcome]) - health(f[other(outcome)]));
  let at = 0;
  // A sip of tea at the start puts someone ahead, but it isn't where a battle turns.
  for (let i = 1; i < frames.length; i++) if (lead[i - 1] <= 0 && lead[i] > 0 && Math.min(...lead.slice(0, i)) < -SLIGHT) at = i;
  if (!at) for (let i = 1; i < frames.length; i++) if (!at || lead[i] - lead[i - 1] > lead[at] - lead[at - 1]) at = i;
  return { at, line: why(frames[at], frames[at - 1], outcome) };
}
