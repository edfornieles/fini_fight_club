import type { Career } from "./career";

/**
 * Collectible kart cosmetics, shared by every Fini on one account.
 * Charms ride on the kart's antenna; trails recolour drift and turbo streaks.
 * Some are earned by racing well, the rest are a Stars sink so a good racer
 * chooses between packs and flair. Nothing here changes kart speed.
 */
export type Charm = "none" | "acorn" | "daisy" | "propeller" | "party" | "crown";
export type TrailStyle = "classic" | "rainbow" | "starlight" | "ember" | "bubbles";
type Goal = { stars?: number; earn?: string; check?: (books: Career[]) => boolean };
const wins = (books: Career[], slots: number[]) =>
  books.some((b) => slots.some((s) => b.cups?.[s]?.place === 1));
export const charms: Record<Charm, { name: string; icon: string } & Goal> = {
  none: { name: "Bare antenna", icon: "·" },
  acorn: { name: "Acorn cap", icon: "🌰", stars: 60 },
  daisy: { name: "Daisy", icon: "🌼", earn: "Any podium", check: (b) => b.some((x) => x.place <= 3) },
  party: { name: "Party cone", icon: "🎉", stars: 90 },
  propeller: { name: "Propeller", icon: "🌀", stars: 140 },
  crown: { name: "Moon crown", icon: "👑", earn: "Win a Moonlit cup", check: (b) => wins(b, [2, 5, 8]) },
};
export const trails: Record<TrailStyle, { name: string; colors: string[] } & Goal> = {
  classic: { name: "Classic", colors: ["#68ffff", "#ffb33b", "#ff5fd2"] },
  ember: { name: "Ember", colors: ["#ff9c3a", "#ff5534", "#ffe06a"], stars: 100 },
  bubbles: { name: "Bubbles", colors: ["#bff6ff", "#8fd9ff", "#ffffff"], stars: 80 },
  rainbow: { name: "Rainbow", colors: ["#ff5a6e", "#ffd34d", "#5df08a", "#5cc8ff", "#b77bff"], stars: 180 },
  starlight: {
    name: "Starlight",
    colors: ["#fff6b0", "#c9b8ff", "#ffffff"],
    earn: "Win any Sunset cup",
    check: (b) => wins(b, [1, 4, 7]),
  },
};
export type Closet = { owned: string[]; charm: Charm; trail: TrailStyle };
const key = (owner: string) => `fini.rally.closet.v1.${owner}`;
export function readCloset(owner: string): Closet {
  try {
    const row = JSON.parse(localStorage.getItem(key(owner)) ?? "null");
    if (row && Array.isArray(row.owned) && row.charm in charms && row.trail in trails) return row;
  } catch {
    /* fall through */
  }
  return { owned: [], charm: "none", trail: "classic" };
}
export function saveCloset(owner: string, closet: Closet) {
  try {
    localStorage.setItem(key(owner), JSON.stringify(closet));
  } catch {
    /* private mode: keep it for this visit */
  }
}
export const itemId = (kind: "charm" | "trail", id: string) => kind + ":" + id;
/** Free, earned, or bought. */
export function hasItem(closet: Closet, books: Career[], kind: "charm" | "trail", id: string) {
  const goal: Goal = kind === "charm" ? charms[id as Charm] : trails[id as TrailStyle];
  if (!goal.stars && !goal.check) return true;
  if (goal.check?.(books)) return true;
  return closet.owned.includes(itemId(kind, id));
}
