/**
 * Collectible card rarity for the 10-Fini starter booster pack.
 *
 * Purely visual luck & collecting fun — in Fight Club runs, owned starters
 * always begin at Tier 1 stats so rarity never creates pay-to-win.
 */
import type { Fini } from "../game/run/roster";

export type RarityId = "common" | "uncommon" | "rare" | "ultra" | "mythic";

export interface RarityMeta {
  id: RarityId;
  label: string;
  emoji: string;
  stars: number;
  bg: string;
  fg: string;
  glow: string;
}

export const RARITY_META: Record<RarityId, RarityMeta> = {
  common: {
    id: "common",
    label: "Common",
    emoji: "●",
    stars: 1,
    bg: "#ffffff",
    fg: "#64748b",
    glow: "transparent",
  },
  uncommon: {
    id: "uncommon",
    label: "Uncommon",
    emoji: "✦",
    stars: 2,
    bg: "#dcfce7",
    fg: "#15803d",
    glow: "rgba(34, 197, 94, 0.25)",
  },
  rare: {
    id: "rare",
    label: "Rare",
    emoji: "💎",
    stars: 3,
    bg: "#e0f2fe",
    fg: "#0369a1",
    glow: "rgba(56, 189, 248, 0.4)",
  },
  ultra: {
    id: "ultra",
    label: "Ultra Rare",
    emoji: "🌈",
    stars: 4,
    bg: "#fae8ff",
    fg: "#a21caf",
    glow: "rgba(217, 70, 239, 0.45)",
  },
  mythic: {
    id: "mythic",
    label: "Mythic",
    emoji: "👑",
    stars: 5,
    bg: "#fef3c7",
    fg: "#b45309",
    glow: "rgba(245, 158, 11, 0.55)",
  },
};

export function rarityForTier(tier: number): RarityMeta {
  if (tier >= 6) return RARITY_META.mythic;
  if (tier === 5) return RARITY_META.ultra;
  if (tier === 4) return RARITY_META.rare;
  if (tier === 3) return RARITY_META.uncommon;
  return RARITY_META.common;
}

export function rarityForFini(f: Pick<Fini, "tier">): RarityMeta {
  return rarityForTier(f.tier);
}

/** Playful summary badge for the 10-card pack pull. */
export function packLuckSummary(finis: Pick<Fini, "tier">[]): string {
  const mythic = finis.filter((f) => f.tier >= 6).length;
  const ultra = finis.filter((f) => f.tier === 5).length;
  const rare = finis.filter((f) => f.tier === 4).length;

  if (mythic > 0) {
    return `Whoa — lucky pull! ${mythic} Mythic${mythic > 1 ? "s" : ""}${ultra ? ` & ${ultra} Ultra Rare` : ""} inside!`;
  }
  if (ultra > 0) {
    return `Sparkly pull! ${ultra} Ultra Rare${ultra > 1 ? "s" : ""}${rare ? ` & ${rare} Rare` : ""} inside!`;
  }
  if (rare > 0) {
    return `Nice pack! ${rare} Rare${rare > 1 ? "s" : ""} waiting for you.`;
  }
  return "A cozy squad of ten — pick your three forever friends!";
}

/** What a rarer card brings: a small stat bonus and, from Rare up, one special
 *  move it can use once per battle. Kept small so a well-levelled common can
 *  still win (packs are earned by playing, never bought). */
export interface RarityPerk {
  bonus?: string;
  special?: { icon: string; name: string; summary: string };
}
export const RARITY_PERKS: Record<RarityId, RarityPerk> = {
  common: {},
  uncommon: { bonus: "+1 HP" },
  rare: {
    bonus: "+1 HP · +1 ATK",
    special: { icon: "🫧", name: "Bubble Guard", summary: "Once per battle: blocks the next hit." },
  },
  ultra: {
    bonus: "+2 HP · +1 ATK",
    special: { icon: "🌈", name: "Rainbow Burst", summary: "Once per battle: a double-strength hit." },
  },
  mythic: {
    bonus: "+2 HP · +2 ATK",
    special: { icon: "👑", name: "Crown Cheer", summary: "Once per battle: heals your whole team +2." },
  },
};
