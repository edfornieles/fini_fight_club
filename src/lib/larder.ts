/** What the team has put by: treats and gear, for the shelves under their room. */
import { PANTRY_SNACKS, type SnackKind } from "../game/energy";
import { GEAR, type GearId } from "../game/gear";

export type LarderId = SnackKind | GearId;
export type Owned = { id: LarderId; n: number };
export const isGear = (id: LarderId): id is GearId => id in GEAR;
export const isTreat = (id: LarderId): id is SnackKind => id in PANTRY_SNACKS;
export const itemName = (id: LarderId) => (isGear(id) ? GEAR[id].name : PANTRY_SNACKS[id].name);
const IDS = [...Object.keys(PANTRY_SNACKS), ...Object.keys(GEAR)] as LarderId[];
export const known = (id: string | null): LarderId | null => IDS.find((x) => x === id) ?? null;

/** Everything there is at least one of, food first. */
export const stock = (treats: Partial<Record<SnackKind, number>>, gear: Partial<Record<GearId, number>>): Owned[] =>
  IDS.map((id) => ({ id, n: (isGear(id) ? gear[id] : treats[id]) ?? 0 })).filter((t) => t.n > 0);

/** How the shelves are laid out for this many things, with a place left for the sign. */
export function shelves(things: number, wide: number) {
  const narrow = wide <= 820, places = things + 1, most = narrow ? 5 : Math.min(9, Math.floor(wide / 120));
  // Four big things to a board while they fit on two boards.
  const across = Math.min(narrow && places <= 8 ? 4 : most, places);
  const rows = Math.ceil(places / across), rowHigh = narrow ? (rows > 2 ? 98 : 118) : 150;
  return { across, rows, rowHigh, high: 18 + rows * rowHigh + (narrow ? 4 : 8) };
}
