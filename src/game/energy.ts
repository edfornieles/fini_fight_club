/**
 * Energy and snacks. Every Fini has up to MAX_ENERGY ⚡. Entering a cup costs
 * each of the three 1 ⚡, and losing the whole cup run costs 1 more. Energy
 * refills on its own (1 ⚡ an hour) or faster with snacks from the pantry.
 * Snacks are only ever earned by playing: battle wins, cups, packs, and a
 * daily gift your best bud finds. Nothing here can be bought with money.
 */
import type { SnackId } from "./dojo/types";

export const MAX_ENERGY = 5;
export const REGEN_MS = 60 * 60 * 1000;
export const ENTRY_COST = 1;
export const LOSS_COST = 1;

/** The same food as in battles, plus the picnic. */
export type SnackKind = SnackId | "picnic";
/** Treats refill energy. `team` treats feed all three at once; price is in ⭐ earned by playing. */
export const PANTRY_SNACKS: Record<SnackKind, { name: string; energy: number; price: number; blurb: string; team?: boolean }> = {
  berry: { name: "Berry", energy: 2, price: 10, blurb: "A juicy little pick-me-up." },
  acorn: { name: "Acorn", energy: 3, price: 15, blurb: "Crunchy, and gone in a flash." },
  chili: { name: "Chili", energy: 3, price: 15, blurb: "Warms them up from the inside." },
  chamomile: { name: "Chamomile", energy: 3, price: 15, blurb: "Calm, sweet and a bit sleepy." },
  lucky_charm: { name: "Lucky Charm", energy: 3, price: 15, blurb: "Tastes of clover and good news." },
  honey: { name: "Honey", energy: 4, price: 25, blurb: "Golden, sticky and very filling." },
  fizzy_pop: { name: "Fizzy Pop", energy: 5, price: 40, blurb: "Fizzes them all the way back to full." },
  picnic: { name: "Picnic Basket", energy: 2, price: 45, blurb: "+2 ⚡ for your whole team at once.", team: true },
};
export const START_PANTRY: Partial<Record<SnackKind, number>> = { berry: 3, acorn: 1 };

/** Stored energy: the value at `at`; regen is worked out when it's read. */
export type EnergyMark = { e: number; at: number };

export function energyNow(mark: EnergyMark | undefined, now: number): number {
  if (!mark) return MAX_ENERGY;
  if (mark.e >= MAX_ENERGY) return MAX_ENERGY;
  return Math.min(MAX_ENERGY, mark.e + Math.floor((now - mark.at) / REGEN_MS));
}

/** Milliseconds until the next ⚡ comes back (0 if full). */
export function msToNext(mark: EnergyMark | undefined, now: number): number {
  if (!mark || energyNow(mark, now) >= MAX_ENERGY) return 0;
  return REGEN_MS - ((now - mark.at) % REGEN_MS);
}

/** Re-anchor after a change, keeping partial progress toward the next ⚡. */
export function withEnergy(mark: EnergyMark | undefined, now: number, delta: number): EnergyMark {
  const cur = energyNow(mark, now);
  const next = Math.max(0, Math.min(MAX_ENERGY, cur + delta));
  if (next >= MAX_ENERGY) return { e: MAX_ENERGY, at: now };
  const carried = mark && cur < MAX_ENERGY ? (now - mark.at) % REGEN_MS : 0;
  return { e: next, at: now - carried };
}

export function drawSnacks(seed: number, n: number): SnackKind[] {
  let s = seed >>> 0 || 1;
  const out: SnackKind[] = [];
  for (let i = 0; i < n; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    out.push(s % 3 === 0 ? "acorn" : "berry");
  }
  return out;
}

export function formatWait(ms: number): string {
  const m = Math.ceil(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}
