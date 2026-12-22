/**
 * Team HQ identity — lets the player name their squad ("My Guys" by default).
 * Persisted locally so the team room, profiles, and battles share one name.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface TeamState {
  teamName: string;
  setTeamName: (name: string) => void;
}

export const useTeamStore = create<TeamState>()(
  persist(
    (set) => ({
      teamName: "My Guys",
      setTeamName: (name) => set({ teamName: name.trim().slice(0, 28) || "My Guys" }),
    }),
    { name: "fini-team-hq-v1" },
  ),
);

export interface TeamRunSummary {
  wins: number;
  losses: number;
  trophies: number;
  bestTrophies: number;
  totalXp: number;
  badges: string[];
}

import { useDojoCareer } from "./dojoStore";
import { SOUVENIRS } from "../game/dojo";

/** Reads real saved Cozy Dojo progress & trophies won (never fabricated). */
export function readTeamSummary(starterIds: number[]): TeamRunSummary {
  const {
    matchesWon: wins,
    matchesLost: losses,
    cupsWon: trophies,
    xpByToken,
    souvenirs,
  } = useDojoCareer.getState();
  const totalXp = starterIds.reduce((sum, id) => sum + (xpByToken[id] ?? 0), 0);
  const badges: string[] = [];
  if (wins) badges.push("🥇 First Win");
  if (trophies) badges.push(`🏆 ${trophies} Cup${trophies > 1 ? "s" : ""}`);
  for (const sid of souvenirs) {
    const item = SOUVENIRS.find((x) => x.id === sid);
    if (item) badges.push(`${item.emoji} ${item.label}`);
  }
  return { wins, losses, trophies, bestTrophies: trophies, totalXp, badges };
}
