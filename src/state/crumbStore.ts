/**
 * Crumbs 🍪 — the in-battle currency.
 *
 * Distinct from CUTE$ (which is the entry stake + prize for battles).
 * Crumbs pay for items, potions, snacks, shop rerolls — the small-stakes
 * tactical decisions a player makes between fights.
 *
 * Why two currencies?
 *   CUTE$  → the bankroll. Used to enter battles, won as prizes, cashed out
 *             to real money at the cashout tier.
 *   Crumbs → the per-run economy. Replenished automatically (1 battle = +20
 *             crumbs), reset on bust/restart. Skill at managing crumbs
 *             determines whether you can afford the right items at the right
 *             moment without dipping into your CUTE$ bankroll.
 *
 * Persisted to localStorage; reset by useFiniRecords.reset() callers.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";

// Super Auto Pets-style TIGHT allowance. In SAP you get a flat 10 gold each shop
// turn (win or lose), a pet costs 3 and a roll costs 1 — so ~3 actions a round,
// no hoarding, and the whole tension is "did I spend it on the right thing?".
//
// Our round grant is deliberately just enough to get the team back into battle:
// recharge one tired Fini (Energy Potion = 10 🍪) OR a couple of rerolls (2 🍪
// each) OR one cheap item — not a shopping spree. It's near-flat by outcome so a
// loss never locks you out (you can always afford to recharge and re-enter), but
// it never feels generous.
//
//   Start  = 10 🍪 — exactly one round's allowance
//   Win    = +12 🍪 — a slight edge for winning
//   Loss   = +10 🍪 — still exactly enough to recharge and try again
const STARTING_CRUMBS = 10;
const CRUMBS_PER_WIN  = 12;
const CRUMBS_PER_LOSS = 10;

interface CrumbState {
  crumbs: number;
  /** Spend N crumbs. Returns false (and does nothing) if insufficient. */
  spend: (n: number) => boolean;
  /** Add N crumbs. */
  earn: (n: number) => void;
  /** Force-set the balance (used by restart + dev tools). */
  setCrumbs: (n: number) => void;
  /** Reset to the fresh-run starting amount. */
  resetRun: () => void;
  /** Award the per-battle drip — outcome-dependent (win > loss). */
  rewardBattle: (outcome: "win" | "loss" | "draw") => void;
}

export const useCrumbStore = create<CrumbState>()(
  persist(
    (set, get) => ({
      crumbs: STARTING_CRUMBS,
      spend: (n) => {
        if (get().crumbs < n) return false;
        set(s => ({ crumbs: s.crumbs - n }));
        return true;
      },
      earn:        (n) => set(s => ({ crumbs: s.crumbs + n })),
      setCrumbs:   (n) => set({ crumbs: n }),
      resetRun:    ()  => set({ crumbs: STARTING_CRUMBS }),
      rewardBattle: (outcome) => set(s => ({
        crumbs: s.crumbs + (outcome === "win" ? CRUMBS_PER_WIN : outcome === "draw" ? Math.floor((CRUMBS_PER_WIN + CRUMBS_PER_LOSS) / 2) : CRUMBS_PER_LOSS),
      })),
    }),
    { name: "fini-crumbs-v1" }
  )
);

export const CRUMBS_PER_WIN_AMOUNT  = CRUMBS_PER_WIN;
export const CRUMBS_PER_LOSS_AMOUNT = CRUMBS_PER_LOSS;
export const CRUMBS_STARTING_AMOUNT = STARTING_CRUMBS;
