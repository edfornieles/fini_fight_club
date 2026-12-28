/** Roughly how old the player is, asked once before their first chat. It stays on this device; only the chat hears it. */
import { create } from "zustand";
import { isAge, type SaidAge } from "../world/ages";
import { useAccount } from "./accountStore";

const owner = () => useAccount.getState().id ?? "guest";
const key = (o: string) => `fini.account.${o}.age`;
const saved = (o: string): SaidAge | null => { try { const v = localStorage.getItem(key(o)); return isAge(v) ? v : null; } catch { return null; } };

export const useAge = create<{ owner: string; age: SaidAge | null; say: (age: SaidAge) => void }>((set, get) => ({
  owner: owner(),
  age: saved(owner()),
  say: (age) => {
    set({ age });
    try { localStorage.setItem(key(get().owner), age); } catch { /* blocked: known until the page closes */ }
  },
}));
useAccount.subscribe(() => { const o = owner(); if (o !== useAge.getState().owner) useAge.setState({ owner: o, age: saved(o) }); });
