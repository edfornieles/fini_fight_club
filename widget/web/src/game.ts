/** Who you have, what they're called, what they're linked to. Saved on the phone on every change. */
import { create } from "zustand";
import { roster, type Fini } from "../../../src/game/run/roster";
import { alone, cleanKept, type Kept } from "../../../src/world/homeSync";
import { PACK_STARS, WELCOME_STARS } from "../../../src/world/account";
import { larder } from "./care";
import { load, save, type Link } from "./native";
import { FAMILY, rarity } from "./families";
import type { BallId } from "./balls";
import { type FindId, FINDS } from "./trips";

export const byId = new Map<number, Fini>(roster.map((f) => [f.tokenId, f]));
export const PACK = 5, NEXT_PACK = 3;
export { PACK_STARS };

/** What an account has too. */
export type Mine = { finis: number[]; favourite: number; names: Record<string, string>; stars: number };

export type Saved = Mine & {
  adult: boolean;
  links: Record<string, Link>;
  /** Treats, closeness, the daily gift and jobs. See care.ts. */
  kept: Kept;
  /** The fini.boo account this phone belongs to, what it had before that, and what the account hasn't heard yet. See member.ts. */
  account: { id: string; email: string } | null;
  aside: Mine | null;
  unsent: { favourite?: number; names?: Record<string, string> };
  quiet: boolean;
  /** Hold the widget still. */
  still: boolean;
  /** Best score with the ball, and the ball you play with. */
  best: number;
  ball: BallId;
  /** The minute you chose a favourite, and the day of the last thing you unwrapped. Outings are worked out from these. */
  met: number;
  unwrapped: number;
  /** Everything brought home, oldest first, and what stands about the place, newest first. */
  finds: FindId[];
  out: FindId[];
  /** Little things you told a Fini. They stay on this phone. */
  told: string[];
  /** The last day it was woken in the morning. */
  woke: number;
};
export const FRESH: Saved = { adult: false, finis: [], favourite: 0, names: {}, stars: WELCOME_STARS, links: {}, kept: alone(), account: null, aside: null, unsent: {}, quiet: false, still: false, best: 0, ball: "star", met: 0, unwrapped: 0, finds: [], out: [], told: [], woke: 0 };

const read = (): Saved => { const s = load(); const known = (l?: FindId[]) => (l ?? []).filter((f) => f in FINDS); /* the duck was taken out */ return { ...FRESH, ...s, finds: known(s.finds), out: known(s.out), kept: cleanKept(s.kept) ?? alone() }; };

type Game = Saved & { set: (change: Partial<Saved>) => void; reload: () => void };
export const useGame = create<Game>((put, get) => ({
  ...read(),
  set: (change) => {
    put(change);
    const s = get();
    // The widget can only read what is saved, so it gets everyone's name and family, and what's in the cupboard.
    save({ larder: larder(s.finis, s.kept), ...Object.fromEntries((Object.keys(FRESH) as (keyof Saved)[]).map((k) => [k, s[k]])), called: Object.fromEntries(s.finis.map((id) => [id, nameOf(id, s.names)])), kin: Object.fromEntries(s.finis.map((id) => [id, byId.get(id)?.family])) });
  },
  reload: () => put(read()),
}));

export const nameOf = (id: number, names = useGame.getState().names) => names[id] ?? byId.get(id)?.name ?? "Finiboo";

/** Rarer Finis turn up less often. Always new ones, and a first pack always has something special in it. */
const ODDS: Record<string, number> = { common: 10, uncommon: 6, rare: 3.5, ultra: 2, mythic: 1 };
export function drawPack(owned: number[], count: number, random: () => number = Math.random): number[] {
  const left = roster.filter((f) => !owned.includes(f.tokenId));
  const out: Fini[] = [];
  const take = (from: Fini[]) => {
    let r = random() * from.reduce((n, f) => n + ODDS[rarity(f).id], 0);
    const f = from.find((x) => (r -= ODDS[rarity(x).id]) <= 0) ?? from[from.length - 1];
    out.push(f);
    left.splice(left.indexOf(f), 1);
  };
  while (out.length < count && left.length) {
    // Spread across families, so a first pack looks like five different creatures.
    const fresh = left.filter((f) => !out.some((o) => o.family === f.family));
    const special = out.length === count - 1 && !out.some((o) => rarity(o).stars >= 3) ? (fresh.length ? fresh : left).filter((f) => rarity(f).stars >= 3) : [];
    take(special.length ? special : fresh.length ? fresh : left);
  }
  // Best one last.
  return out.sort((a, b) => rarity(a).stars - rarity(b).stars).map((f) => f.tokenId);
}

export type Shelf = { key: string; title: string; colour: string; have: number; clans: { clan: string; finis: Fini[] }[] };
/** The whole collection, in order: by family (with its clans inside), or clan by clan. */
export function shelves(by: "family" | "clan"): Shelf[] {
  const owned = new Set(useGame.getState().finis);
  const has = (l: Fini[]) => l.filter((f) => owned.has(f.tokenId)).length;
  const families = [...new Set(roster.map((f) => f.family))].map((family) => {
    const all = roster.filter((f) => f.family === family);
    const clans = [...new Set(all.map((f) => f.clan))].sort().map((clan) => ({ clan, finis: all.filter((f) => f.clan === clan) }));
    return { key: family as string, title: FAMILY[family].name, colour: FAMILY[family].color, have: has(all), clans };
  }).sort((a, b) => a.title.localeCompare(b.title));
  if (by === "family") return families;
  return families.flatMap((s) => s.clans.map((c) => ({ key: `${s.key}/${c.clan}`, title: c.clan, colour: s.colour, have: has(c.finis), clans: [c] })))
    .sort((a, b) => a.title.localeCompare(b.title));
}
