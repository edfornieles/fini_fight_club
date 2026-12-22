/** Per-account energy and snack pantry, saved in this browser. */
import { create } from "zustand";
import { useAccount } from "./accountStore";
import {
  ENTRY_COST, LOSS_COST, MAX_ENERGY, PANTRY_SNACKS, START_PANTRY, energyNow, withEnergy,
  type EnergyMark, type SnackKind,
} from "../game/energy";

type Saved = { energy: Record<string, EnergyMark>; pantry: Record<SnackKind, number>; budGiftDay?: string };
type State = Saved & {
  owner: string;
  /** Bumped every minute so energy bars refill on screen. */
  tick: number;
  energyOf: (tokenId: number) => number;
  /** Charge each Fini to enter a cup. Returns the names of tired ones instead if any can't go. */
  enterCup: (ids: number[]) => number[];
  loseCup: (ids: number[]) => void;
  feed: (tokenId: number, kind: SnackKind) => number;
  addSnacks: (list: SnackKind[]) => void;
  claimBudGift: (budId: number | null) => SnackKind | null;
};

const owner = () => useAccount.getState().id ?? "guest";
const key = (o: string) => `fini.account.${o}.energy`;
const blank = (): Saved => ({ energy: {}, pantry: { ...START_PANTRY } });
function read(o: string): Saved {
  try {
    const raw = localStorage.getItem(key(o));
    return raw ? { ...blank(), ...JSON.parse(raw) } : blank();
  } catch {
    return blank();
  }
}
const today = () => new Date().toISOString().slice(0, 10);

export const useEnergy = create<State>((set, get) => {
  const write = (patch: Partial<Saved>) => {
    const { owner: o, energy, pantry, budGiftDay } = { ...get(), ...patch };
    set(patch);
    try {
      localStorage.setItem(key(o), JSON.stringify({ energy, pantry, budGiftDay }));
    } catch {
      /* private mode: keep it in memory */
    }
  };
  return {
    owner: owner(),
    tick: 0,
    ...read(owner()),
    energyOf: (id) => energyNow(get().energy[id], Date.now()),
    enterCup: (ids) => {
      const now = Date.now(), energy = { ...get().energy };
      const tired = ids.filter((id) => energyNow(energy[id], now) < ENTRY_COST);
      if (tired.length) return tired;
      for (const id of ids) energy[id] = withEnergy(energy[id], now, -ENTRY_COST);
      write({ energy });
      return [];
    },
    loseCup: (ids) => {
      const now = Date.now(), energy = { ...get().energy };
      for (const id of ids) energy[id] = withEnergy(energy[id], now, -LOSS_COST);
      write({ energy });
    },
    feed: (id, kind) => {
      const { pantry, energy } = get();
      if (!pantry[kind]) return 0;
      const now = Date.now(), before = energyNow(energy[id], now);
      const mark = withEnergy(energy[id], now, PANTRY_SNACKS[kind].energy);
      write({ pantry: { ...pantry, [kind]: pantry[kind] - 1 }, energy: { ...energy, [id]: mark } });
      return Math.min(MAX_ENERGY, energyNow(mark, now)) - before;
    },
    addSnacks: (list) => {
      const pantry = { ...get().pantry };
      for (const k of list) pantry[k] = (pantry[k] ?? 0) + 1;
      write({ pantry });
    },
    claimBudGift: (budId) => {
      if (budId == null || get().budGiftDay === today()) return null;
      const kind: SnackKind = Math.random() < 0.3 ? "cookie" : "strawberry";
      const pantry = { ...get().pantry, [kind]: (get().pantry[kind] ?? 0) + 1 };
      write({ pantry, budGiftDay: today() });
      return kind;
    },
  };
});

useAccount.subscribe(() => {
  const o = owner();
  if (o !== useEnergy.getState().owner) useEnergy.setState({ owner: o, ...read(o) });
});
if (typeof window !== "undefined") setInterval(() => useEnergy.setState((s) => ({ tick: s.tick + 1 })), 60_000);
