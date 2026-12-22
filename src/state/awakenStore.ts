/** Awakening: when a Fini becomes your Soulmate, they can rise one rarity and wake a hidden talent. */
import { create } from "zustand";
import { useAccount } from "./accountStore";

const owner = () => useAccount.getState().id ?? "guest";
const key = (o: string) => `fini.account.${o}.awakened`;
const load = (o: string): Record<number, number> => { try { return JSON.parse(localStorage.getItem(key(o)) ?? "{}") ?? {}; } catch { return {}; } };

export const useAwaken = create<{ owner: string; steps: Record<number, number>; awaken: (id: number) => void }>((set, get) => ({
  owner: owner(),
  steps: load(owner()),
  awaken: (id) => {
    const steps = { ...get().steps, [id]: (get().steps[id] ?? 0) + 1 };
    set({ steps });
    try { localStorage.setItem(key(get().owner), JSON.stringify(steps)); } catch { /* full */ }
  },
}));
useAccount.subscribe(() => { const o = owner(); if (o !== useAwaken.getState().owner) useAwaken.setState({ owner: o, steps: load(o) }); });
