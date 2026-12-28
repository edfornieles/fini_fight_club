/** How close you are to each Finiboo: battles together plus care at home. A view of the player's home (homeStore.ts),
 *  except what they call you, which stays on this device. */
import { create } from "zustand";
import { closeness } from "../world/home";
import { useAccount } from "./accountStore";
import { atHome, useHome } from "./homeStore";

export type Level = { at: number; name: string; icon: string; unlock: string };
export const LEVELS: Level[] = [
  { at: 0, name: "New pals", icon: "🌱", unlock: "Says hello when you visit" },
  { at: 4, name: "Buddies", icon: "🌼", unlock: "Calls you by a nickname you choose" },
  { at: 10, name: "Best friends", icon: "💖", unlock: "A happy dance in their room" },
  { at: 20, name: "Soulmates", icon: "✨", unlock: "Can Awaken: rise one rarity and wake a hidden talent" },
];
type State = { owner: string; lastSeen: number | null; nickname: string; cuddle: (id: number) => void; /** Returns the Stars it earned. */ play: (id: number, hits: number) => number; visit: (id: number) => void; seen: () => void; setNickname: (n: string) => void };

const owner = () => useAccount.getState().id ?? "guest";
const key = (o: string) => `fini.account.${o}.friendship`;
const saved = (o: string): Record<string, unknown> => { try { return JSON.parse(localStorage.getItem(key(o)) ?? "null") ?? {}; } catch { return {}; } };
const nicknameOf = (o: string) => { const n = saved(o).nickname; return typeof n === "string" ? n : ""; };

export const useFriendship = create<State>((set, get) => ({
  owner: owner(),
  lastSeen: useHome.getState().home.seen,
  nickname: nicknameOf(owner()),
  cuddle: (fini) => void atHome({ do: "cuddle", fini }),
  play: (fini, hits) => atHome({ do: "play", fini, hits }).stars,
  visit: (fini) => void atHome({ do: "visit", fini }),
  seen: () => void atHome({ do: "seen" }),
  setNickname: (n) => {
    const nickname = n.slice(0, 16);
    set({ nickname });
    try { localStorage.setItem(key(get().owner), JSON.stringify({ ...saved(get().owner), nickname })); } catch { /* blocked */ }
  },
}));
useHome.subscribe((s) => useFriendship.setState({ lastSeen: s.home.seen }));
useAccount.subscribe(() => { const o = owner(); if (o !== useFriendship.getState().owner) useFriendship.setState({ owner: o, nickname: nicknameOf(o) }); });

/** Closeness with one Finiboo: every battle together counts, and so does care at home. */
export const useFriendPoints = (id: number): number => useHome((s) => closeness(s.home, id));
export function levelFor(points: number) {
  let i = 0;
  while (i + 1 < LEVELS.length && points >= LEVELS[i + 1].at) i++;
  return { level: LEVELS[i], index: i, next: LEVELS[i + 1] ?? null };
}
