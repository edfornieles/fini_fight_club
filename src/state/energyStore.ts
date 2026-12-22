/** Per-account energy and snack pantry, saved in this browser. */
import { create } from "zustand";
import { useAccount } from "./accountStore";
import { GEAR, type GearId } from "../game/gear";
import {
  ENTRY_COST, LOSS_COST, MAX_ENERGY, PANTRY_SNACKS, START_PANTRY, energyNow, withEnergy,
  type EnergyMark, type SnackKind,
} from "../game/energy";

type Saved = {
  energy: Record<string, EnergyMark>;
  pantry: Partial<Record<SnackKind, number>>;
  gear: Partial<Record<GearId, number>>;
  /** Gear each Fini is wearing into their next cup. */
  equipped: Partial<Record<number, GearId>>;
  budGiftDay?: string;
};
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
  addGear: (list: GearId[]) => void;
  claimBudGift: (budId: number | null) => SnackKind | null;
  /** Feed a team treat (picnic) to several Finis at once. */
  feedTeam: (ids: number[], kind: SnackKind) => boolean;
  buySnack: (kind: SnackKind) => boolean;
  buyGear: (id: GearId) => boolean;
  /** Put gear on a Fini (null takes it off back into the bag). */
  equip: (tokenId: number, id: GearId | null) => void;
  /** Hand the team's equipped gear to a cup run and use it up. */
  takeGearForCup: (ids: number[]) => Partial<Record<number, GearId>>;
};

const owner = () => useAccount.getState().id ?? "guest";
const key = (o: string) => `fini.account.${o}.energy`;
const blank = (): Saved => ({ energy: {}, pantry: { ...START_PANTRY }, gear: {}, equipped: {} });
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
    const { owner: o, energy, pantry, gear, equipped, budGiftDay } = { ...get(), ...patch };
    set(patch);
    try {
      localStorage.setItem(key(o), JSON.stringify({ energy, pantry, gear, equipped, budGiftDay }));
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
      // A full Fini doesn't eat, so the treat stays in the pantry.
      if (before >= MAX_ENERGY) return 0;
      const mark = withEnergy(energy[id], now, PANTRY_SNACKS[kind].energy);
      write({ pantry: { ...pantry, [kind]: (pantry[kind] ?? 0) - 1 }, energy: { ...energy, [id]: mark } });
      void import("./dailyStore").then((m) => m.useDaily.getState().bump("feed"));
      void import("./friendshipStore").then((m) => m.useFriendship.getState().feed(id));
      return Math.min(MAX_ENERGY, energyNow(mark, now)) - before;
    },
    addSnacks: (list) => {
      const pantry = { ...get().pantry };
      for (const k of list) pantry[k] = (pantry[k] ?? 0) + 1;
      write({ pantry });
    },
    addGear: (list) => {
      const gear = { ...get().gear };
      for (const g of list) gear[g] = (gear[g] ?? 0) + 1;
      write({ gear });
    },
    feedTeam: (ids, kind) => {
      const { pantry, energy } = get();
      if (!pantry[kind]) return false;
      const now = Date.now(), next = { ...energy };
      if (ids.every((id) => energyNow(energy[id], now) >= MAX_ENERGY)) return false;
      for (const id of ids) next[id] = withEnergy(next[id], now, PANTRY_SNACKS[kind].energy);
      write({ pantry: { ...pantry, [kind]: (pantry[kind] ?? 0) - 1 }, energy: next });
      void import("./dailyStore").then((m) => m.useDaily.getState().bump("feed"));
      void import("./friendshipStore").then((m) => { for (const id of ids) m.useFriendship.getState().feed(id); });
      return true;
    },
    buySnack: (kind) => {
      if (!useAccount.getState().spendStars(PANTRY_SNACKS[kind].price)) return false;
      const pantry = get().pantry;
      write({ pantry: { ...pantry, [kind]: (pantry[kind] ?? 0) + 1 } });
      return true;
    },
    buyGear: (id) => {
      if (!useAccount.getState().spendStars(GEAR[id].price)) return false;
      const gear = get().gear;
      write({ gear: { ...gear, [id]: (gear[id] ?? 0) + 1 } });
      return true;
    },
    equip: (tokenId, id) => {
      const gear = { ...get().gear }, equipped = { ...get().equipped };
      const old = equipped[tokenId];
      if (old) gear[old] = (gear[old] ?? 0) + 1;
      if (id) {
        if (!gear[id]) return;
        gear[id] = gear[id]! - 1;
        equipped[tokenId] = id;
      } else delete equipped[tokenId];
      write({ gear, equipped });
    },
    takeGearForCup: (ids) => {
      const equipped = { ...get().equipped }, taken: Partial<Record<number, GearId>> = {};
      for (const id of ids) if (equipped[id]) { taken[id] = equipped[id]; delete equipped[id]; }
      write({ equipped });
      return taken;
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
