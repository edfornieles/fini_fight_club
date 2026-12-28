/** Energy, treats and gear: a view of the player's home (homeStore.ts). */
import { create } from "zustand";
import { GEAR, type GearId } from "../game/gear";
import { isFree } from "../game/dojo/items";
import type { SnackId } from "../game/dojo/types";
import { PANTRY_SNACKS, energyNow, type EnergyMark, type SnackKind } from "../game/energy";
import { useAccount } from "./accountStore";
import { atHome, useHome } from "./homeStore";

type Seen = {
  energy: Record<string, EnergyMark>;
  pantry: Partial<Record<SnackKind, number>>;
  gear: Partial<Record<GearId, number>>;
  /** Gear each Finiboo is wearing into their next cup. */
  equipped: Partial<Record<number, GearId>>;
  /** Races already run in the piece of each kind that is in use. */
  worn: Partial<Record<GearId, number>>;
  tick: number;
};
type State = Seen & {
  energyOf: (tokenId: number) => number;
  /** Charge each one to enter a cup. Returns the tired ones instead if any can't go. */
  enterCup: (ids: number[]) => number[];
  loseCup: (ids: number[]) => void;
  /** The energy and closeness it gained, or null if there was no treat or it's too full. */
  feed: (tokenId: number, kind: SnackKind) => { energy: number; closer: number } | null;
  addSnacks: (list: SnackKind[]) => void;
  /** Bought treats go into the bag for a cup. False if one of them isn't there any more. */
  packForCup: (bag: SnackId[]) => boolean;
  claimBudGift: (budId: number | null) => SnackKind | null;
  addGear: (list: GearId[]) => void;
  /** Feed a team treat (picnic) to several at once. */
  feedTeam: (ids: number[]) => boolean;
  buySnack: (kind: SnackKind) => boolean;
  buyGear: (id: GearId) => boolean;
  /** Put gear on a Finiboo (null takes it off back into the bag). */
  equip: (tokenId: number, id: GearId | null) => void;
  /** Count one race against whatever this one is wearing. */
  raceInGear: (tokenId: number) => void;
  /** Hand the team's equipped gear to a cup run and use it up. */
  takeGearForCup: (ids: number[]) => Partial<Record<number, GearId>>;
};

const seen = (): Seen => {
  const { home, tick } = useHome.getState();
  return { energy: home.energy, pantry: home.treats, gear: home.gear, equipped: home.wearing, worn: home.worn, tick };
};
export const useEnergy = create<State>((_, get) => ({
  ...seen(),
  energyOf: (id) => energyNow(get().energy[id], Date.now()),
  enterCup: (ids) => (atHome({ do: "cup", finis: ids }).ok ? [] : ids.filter((id) => get().energyOf(id) < 1)),
  loseCup: (ids) => void atHome({ do: "lose", finis: ids }),
  feed: (fini, treat) => { const { ok, energy, closer } = atHome({ do: "feed", fini, treat }); return ok ? { energy, closer } : null; },
  addSnacks: (list) => { if (list.length) atHome({ do: "treats", list }); },
  addGear: (list) => { if (list.length) atHome({ do: "gear", list }); },
  feedTeam: (finis) => atHome({ do: "picnic", finis }).ok,
  buySnack: (kind) => useAccount.getState().spendStars(PANTRY_SNACKS[kind].price) && atHome({ do: "treats", list: [kind] }).ok,
  buyGear: (id) => useAccount.getState().spendStars(GEAR[id].price) && atHome({ do: "gear", list: [id] }).ok,
  equip: (fini, gear) => void atHome({ do: "wear", fini, gear }),
  raceInGear: (fini) => void atHome({ do: "race", fini }),
  takeGearForCup: (ids) => {
    const on = get().equipped, taken: Partial<Record<number, GearId>> = {};
    for (const id of ids) if (on[id]) taken[id] = on[id];
    if (Object.keys(taken).length) atHome({ do: "use", finis: ids });
    return taken;
  },
  packForCup: (bag) => {
    const list = bag.filter((id) => !isFree(id));
    return !list.length || atHome({ do: "pack", list }).ok;
  },
  claimBudGift: (budId) => (budId == null ? null : atHome({ do: "find" }).treats[0] ?? null),
}));
useHome.subscribe(() => useEnergy.setState(seen()));
