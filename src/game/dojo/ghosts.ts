import { readSnapshot, snapshot } from "./challenges";
import { baseUnit, type DojoRun } from "./index";
import { roster } from "../run/roster";
import { cupFor, type Tier } from "./ladder";
import { GEAR_MAX_BONUS } from "../gear";

export type GhostRow = {
  id: string;
  owner_id: string | null;
  cup_tier: Tier;
  round: number;
  wins: number;
  units: { attempt: number; code: string };
};

// Only the roster IDs and the actual pre-fight builds travel. Nicknames stay local.
export function completedGhosts(run: DojoRun, owner: string): GhostRow[] {
  if (run.phase !== "won" && run.phase !== "lost") return [];
  return (run.ghostRounds ?? []).map(({ stage, attempt, team }) => ({
    id: crypto.randomUUID(),
    owner_id: owner === "guest" ? null : owner,
    cup_tier: cupFor(run.tier).id,
    round: stage,
    wins: run.wins,
    units: { attempt, code: snapshot(team) },
  }));
}

export function opponent(units: GhostRow["units"], attempt: number) {
  if (units?.attempt !== attempt || typeof units.code !== "string") return null;
  const team = readSnapshot(units.code);
  if (!team) return null;
  let bonus = 0;
  for (const u of team) {
    const base = baseUnit(roster.find((f) => f.tokenId === u.tokenId)!);
    if (u.atk < base.atk || u.hp < base.hp) return null;
    bonus += u.atk - base.atk + u.hp - base.hp + 2 * ((u.moveLv ?? 1) - 1);
  }
  // Teams saved when snacks and moves were bought with coins could gain this much by each attempt.
  // Pantry gear can add up to GEAR_MAX_BONUS per Fini on top.
  return bonus <= 12 * attempt - 3 + GEAR_MAX_BONUS * team.length ? team : null;
}
