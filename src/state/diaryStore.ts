/** Your best bud's diary: short entries in their own voice, written from things you did together. */
import { create } from "zustand";
import { useAccount } from "./accountStore";
import { useBestBud } from "./bestBud";
import { newNames } from "../lib/newNames";

export type Entry = { at: number; text: string; icon: string };
const owner = () => useAccount.getState().id ?? "guest";
const key = (o: string) => `fini.account.${o}.diary`;
const load = (o: string): Entry[] => { try { return JSON.parse(newNames(localStorage.getItem(key(o))) ?? "[]") ?? []; } catch { return []; } };

export const useDiary = create<{ owner: string; entries: Entry[]; write: (icon: string, text: string) => void; absorb: (entries: Entry[]) => void }>((set, get) => ({
  owner: owner(),
  entries: load(owner()),
  /** Take in the merged copy from the account (state/bondSync.ts). */
  absorb: (entries) => {
    set({ entries });
    try { localStorage.setItem(key(get().owner), JSON.stringify(entries)); } catch { /* full */ }
  },
  write: (icon, text) => {
    const entries = [{ at: Date.now(), icon, text }, ...get().entries].slice(0, 60);
    set({ entries });
    try { localStorage.setItem(key(get().owner), JSON.stringify(entries)); } catch { /* full */ }
  },
}));
useAccount.subscribe(() => { const o = owner(); if (o !== useDiary.getState().owner) useDiary.setState({ owner: o, entries: load(o) }); });

/** Write only about things your best bud was part of; at most one entry of each kind a day. */
export function remember(kind: string, icon: string, text: string, budMustBe?: number[]) {
  const bud = useBestBud.getState().bestBud;
  if (!bud || (budMustBe && !budMustBe.includes(bud))) return;
  const day = new Date().toISOString().slice(0, 10);
  const tag = `fini.diary.${owner()}.${kind}.${day}`;
  try { if (localStorage.getItem(tag)) return; localStorage.setItem(tag, "1"); } catch { /* blocked */ }
  useDiary.getState().write(icon, text);
}
