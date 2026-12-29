/** The postcards your Finiboos have made. They stay on this device: a drawer of them, not a record of where you've been, so no place is kept. */
import { create } from "zustand";
import { MOMENTS, mayMake, type Moment, type Postcard, today } from "../world/postcards";
import { useAccount } from "./accountStore";

const KEEP = 24;
const owner = () => useAccount.getState().id ?? "guest", key = (o: string) => `fini.account.${o}.postcards`;
const ok = (c: Postcard) => Number.isInteger(c?.fini) && MOMENTS.includes(c.moment) && /^\d{4}-\d\d-\d\d$/.test(c.date) && typeof c.part === "string";
const load = (o: string): Postcard[] => { try { const v = JSON.parse(localStorage.getItem(key(o)) ?? "[]"); return Array.isArray(v) ? v.filter(ok) : []; } catch { return []; } };

export const usePostcards = create<{ owner: string; /** Newest first. */ made: Postcard[]; make: (c: Omit<Postcard, "date" | "place" | "name">, date?: string) => void }>((set, get) => ({
  owner: owner(),
  made: load(owner()),
  /** Only if it is time for another. */
  make: ({ fini, moment, part, match }, date = today()) => {
    if (!mayMake(get().made, fini, moment, date)) return;
    const made = [{ fini, moment, part, date, ...(match && { match }) }, ...get().made].slice(0, KEEP);
    set({ made });
    try { localStorage.setItem(key(get().owner), JSON.stringify(made)); } catch { /* full, or blocked */ }
  },
}));
useAccount.subscribe(() => { const o = owner(); if (o !== usePostcards.getState().owner) usePostcards.setState({ owner: o, made: load(o) }); });

/** New enough to be offered: from today or yesterday. */
export const freshOne = (made: readonly Postcard[], fini: number, now = new Date()): Postcard | undefined =>
  made.find((c) => c.fini === fini && Date.parse(today(now)) - Date.parse(c.date) <= 864e5);
export type { Moment };
