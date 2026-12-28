/** The last battle of every cup is a boss: one of the one-of-a-kind special Finis,
 *  leading two of the round's rivals. Each cup's boss fits its island. More bosses can be
 *  added here as the rest of the collection arrives. */
import type { BossRule, DojoUnit } from "./types";
import type { Tier } from "./ladder";

/** `intro` is the boss's rule in one line. Players read it before they pack, so it must be the whole truth. */
export type Boss = { unit: DojoUnit & { rule: BossRule }; title: string; intro: string };

/** Health Mossbeard gets back after each round of blows, and attack Frank gains for each knockout. */
export const REGROW = 1;
export const CHARGE = 2;

const make = (u: Omit<Boss["unit"], "sparks" | "moveLv">): Boss["unit"] => ({ ...u, sparks: 0, moveLv: 2 });

export const BOSSES: Record<Tier, Boss> = {
  meadow: {
    title: "Mossbeard the Forest Wizard",
    intro: `His tea gives him ${REGROW} ♥ back every round. Hit him hard.`,
    unit: make({ tokenId: 4208, name: "Mossbeard", family: "XTZ", clan: "Wizards", role: "healer", atk: 4, hp: 13, move: "tea_time", held: "chamomile", rule: "regrow" }),
  },
  sunset: {
    title: "Sugarwave the Sea Wizard",
    intro: "His Mega bar starts full. Block his first hit.",
    unit: make({ tokenId: 8538, name: "Sugarwave", family: "AVAX", clan: "Wizards", role: "striker", atk: 6, hp: 14, move: "counter_pop", held: "berry", rule: "wave" }),
  },
  moonlit: {
    title: "Frank of Voltara",
    intro: `Every knockout gives him ${CHARGE} ⚔. Stop him early.`,
    unit: make({ tokenId: 7044, name: "Frank", family: "SOL", clan: "Frank", role: "tank", atk: 5, hp: 16, move: "shell_up", held: "acorn", rule: "charge" }),
  },
};

export const bossFor = (tier: Tier | undefined) => BOSSES[tier ?? "meadow"] ?? BOSSES.meadow;
