/** The last battle of every cup is a boss: one of the one-of-a-kind special Finis,
 *  leading two of the round's rivals. Each cup's boss fits its island. More bosses can be
 *  added here as the rest of the collection arrives. */
import type { DojoUnit } from "./types";
import type { Tier } from "./ladder";

export type Boss = { unit: DojoUnit; title: string; intro: string };

const make = (u: Omit<DojoUnit, "sparks" | "moveLv">): DojoUnit => ({ ...u, sparks: 0, moveLv: 2 });

export const BOSSES: Record<Tier, Boss> = {
  meadow: {
    title: "Mossbeard the Forest Wizard",
    intro: "The oldest Mossling in Acornwood guards the Acorn Cup. His tea heals his friends.",
    unit: make({ tokenId: 4208, name: "Mossbeard", family: "XTZ", clan: "Wizards", role: "healer", atk: 4, hp: 13, move: "tea_time", held: "chamomile" }),
  },
  sunset: {
    title: "Sugarwave the Sea Wizard",
    intro: "A Gumdrop wizard who rides the Splash Bay tide. Hits hard, so block the first blow!",
    unit: make({ tokenId: 8538, name: "Sugarwave", family: "AVAX", clan: "Wizards", role: "striker", atk: 6, hp: 14, move: "counter_pop", held: "fizzy_pop" }),
  },
  moonlit: {
    title: "Frank of Voltara",
    intro: "The crackling Bleeper who built Voltara. Very tough: wear him down.",
    unit: make({ tokenId: 7044, name: "Frank", family: "SOL", clan: "Frank", role: "tank", atk: 5, hp: 16, move: "shell_up", held: "acorn" }),
  },
};

export const bossFor = (tier: Tier | undefined) => BOSSES[tier ?? "meadow"] ?? BOSSES.meadow;
