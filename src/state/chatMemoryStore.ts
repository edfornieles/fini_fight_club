/** What each Fini remembers from talking with you: recent chat lines and little facts you shared
 *  (favourite things, plans, feelings). Kept on this device, per account. */
import { create } from "zustand";
import { useAccount } from "./accountStore";

export type ChatLine = { role: "user" | "assistant"; text: string; at: number };
type Mem = { lines: ChatLine[]; facts: string[] };
type Saved = Record<number, Mem>;

const owner = () => useAccount.getState().id ?? "guest";
const key = (o: string) => `fini.account.${o}.chatmemory`;
const load = (o: string): Saved => { try { return JSON.parse(localStorage.getItem(key(o)) ?? "{}") ?? {}; } catch { return {}; } };

export const useChatMemory = create<{ owner: string; byFini: Saved; add: (id: number, line: ChatLine) => void; learn: (id: number, fact: string) => void }>((set, get) => {
  const write = (byFini: Saved) => { set({ byFini }); try { localStorage.setItem(key(get().owner), JSON.stringify(byFini)); } catch { /* full */ } };
  const mem = (id: number): Mem => get().byFini[id] ?? { lines: [], facts: [] };
  return {
    owner: owner(),
    byFini: load(owner()),
    add: (id, line) => { const m = mem(id); write({ ...get().byFini, [id]: { ...m, lines: [...m.lines, line].slice(-40) } }); },
    learn: (id, fact) => {
      const m = mem(id);
      const f = fact.trim().slice(0, 120);
      if (!f || m.facts.some((x) => x.toLowerCase() === f.toLowerCase())) return;
      write({ ...get().byFini, [id]: { ...m, facts: [f, ...m.facts].slice(0, 30) } });
    },
  };
});
useAccount.subscribe(() => { const o = owner(); if (o !== useChatMemory.getState().owner) useChatMemory.setState({ owner: o, byFini: load(o) }); });
