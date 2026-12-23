/** Friendship with each Fini: battles together (from the dojo journal) plus care at home —
 *  feeding (up to 3 a day) and a daily visit. Saved per account on this device, and to the
 *  account itself for signed-in players (bondSync.ts). */
import { create } from "zustand";
import { useAccount } from "./accountStore";
import { useDojoCareer } from "./dojoStore";

export type Level = { at: number; name: string; icon: string; unlock: string };
export const LEVELS: Level[] = [
  { at: 0, name: "New pals", icon: "🌱", unlock: "Says hello when you visit" },
  { at: 4, name: "Buddies", icon: "🌼", unlock: "Calls you by a nickname you choose" },
  { at: 10, name: "Best friends", icon: "💖", unlock: "A happy dance in their room" },
  { at: 20, name: "Soulmates", icon: "✨", unlock: "Can Awaken: rise one rarity and wake a hidden talent" },
];
type Saved = { care: Record<number, number>; fedToday: Record<number, number>; day: string; visited: Record<number, string>; lastSeen: number | null; nickname: string };
type State = Saved & { owner: string; feed: (id: number) => void; visit: (id: number) => void; seen: () => void; setNickname: (n: string) => void;
  /** Take in the merged copy from the account (state/bondSync.ts). */
  absorb: (c: Pick<Saved, "lastSeen"> & { care: Record<string, number>; visited: Record<string, string> }) => void };

const today = () => new Date().toISOString().slice(0, 10);
const owner = () => useAccount.getState().id ?? "guest";
const key = (o: string) => `fini.account.${o}.friendship`;
const blank = (): Saved => ({ care: {}, fedToday: {}, day: today(), visited: {}, lastSeen: null, nickname: "" });
function load(o: string): Saved {
  try {
    const s = { ...blank(), ...(JSON.parse(localStorage.getItem(key(o)) ?? "null") ?? {}) } as Saved;
    return s.day === today() ? s : { ...s, day: today(), fedToday: {} };
  } catch { return blank(); }
}

export const useFriendship = create<State>((set, get) => {
  const write = (patch: Partial<Saved>) => {
    set(patch);
    const { care, fedToday, day, visited, lastSeen, nickname } = get();
    try { localStorage.setItem(key(get().owner), JSON.stringify({ care, fedToday, day, visited, lastSeen, nickname })); } catch { /* blocked */ }
  };
  const fresh = () => { if (get().day !== today()) set({ day: today(), fedToday: {} }); };
  return {
    owner: owner(),
    ...load(owner()),
    feed: (id) => {
      fresh();
      const n = get().fedToday[id] ?? 0;
      if (n >= 3) return;
      write({ fedToday: { ...get().fedToday, [id]: n + 1 }, care: { ...get().care, [id]: (get().care[id] ?? 0) + 1 } });
    },
    visit: (id) => {
      if (get().visited[id] === today()) return;
      write({ visited: { ...get().visited, [id]: today() }, care: { ...get().care, [id]: (get().care[id] ?? 0) + 1 } });
    },
    seen: () => write({ lastSeen: Date.now() }),
    absorb: ({ care, visited, lastSeen }) => write({ care, visited, lastSeen }),
    setNickname: (nickname) => write({ nickname: nickname.slice(0, 16) }),
  };
});
useAccount.subscribe(() => {
  const o = owner();
  if (o !== useFriendship.getState().owner) useFriendship.setState({ owner: o, ...load(o) });
});

/** Friendship points for one Fini: every battle together counts, and so does care at home. */
export function useFriendPoints(id: number): number {
  const battles = useDojoCareer((s) => s.bonds[id] ?? 0);
  const care = useFriendship((s) => s.care[id] ?? 0);
  return battles + care;
}
export function levelFor(points: number) {
  let i = 0;
  while (i + 1 < LEVELS.length && points >= LEVELS[i + 1].at) i++;
  return { level: LEVELS[i], index: i, next: LEVELS[i + 1] ?? null };
}
