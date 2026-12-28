/** Who you have, what they're called, what they're linked to. Saved on the phone on every change. */
import { create } from "zustand";
import { firstThirty, roster, type Fini } from "../../../src/game/run/roster";
import { alone, cleanKept, type Kept } from "../../../src/world/homeSync";
import { PACK_STARS, WELCOME_STARS } from "../../../src/world/account";
import { larder } from "./care";
import { type Config, load, save, type Link } from "./native";
import { rarity } from "./families";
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
  /** The towns each one watched before it was linked to something else, for when it goes back to the weather. */
  been: Record<string, Config>;
  /** Treats, closeness, the daily gift and jobs. See care.ts. */
  kept: Kept;
  /** The fini.boo account this phone belongs to, what it had before that, and what the account hasn't heard yet. See member.ts. */
  account: { id: string; email: string } | null;
  aside: Mine | null;
  /** How many on the account are newer than this version of the app. */
  newer: number;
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
  /** Who put its suitcase down to play with you, and which day: "1077 20815". */
  unpacked: string;
  /** They asked not to be in the daily totals. See totals.ts. */
  uncounted: boolean;
};
export const FRESH: Saved = { adult: false, finis: [], favourite: 0, names: {}, stars: WELCOME_STARS, links: {}, been: {}, kept: alone(), account: null, aside: null, newer: 0, unsent: {}, quiet: false, still: false, best: 0, ball: "star", met: 0, unwrapped: 0, finds: [], out: [], told: [], woke: 0, unpacked: "", uncounted: false };

const read = (): Saved => { const s = load(); const known = (l?: FindId[]) => (l ?? []).filter((f) => f in FINDS); /* the duck was taken out */ return { ...FRESH, ...s, finds: known(s.finds), out: known(s.out), kept: cleanKept(s.kept) ?? alone() }; };

type Game = Saved & { set: (change: Partial<Saved>) => void; reload: () => void };
export const useGame = create<Game>((put, get) => ({
  ...read(),
  set: (change) => {
    put(change);
    const s = get();
    // The widget can only read what is saved, so it gets everyone's name and family, and what's in the cupboard.
    save({ larder: larder(s.finis, s.kept), ...Object.fromEntries((Object.keys(FRESH) as (keyof Saved)[]).map((k) => [k, s[k]])), called: Object.fromEntries(s.finis.map((id) => [id, nameOf(id, s.names)])) });
  },
  reload: () => put(read()),
}));

export const nameOf = (id: number, names = useGame.getState().names) => names[id] ?? byId.get(id)?.name ?? "Finiboo";

/** Everyone there is to collect: only the first thirty until there is an account to keep the others on. */
export const everyone = (account: unknown): Fini[] => (account ? roster : firstThirty);

/** Rarer Finis turn up less often. Always new ones, and a first pack always has something special in it. */
const ODDS: Record<string, number> = { common: 10, uncommon: 6, rare: 3.5, ultra: 2, mythic: 1 };
export function drawPack(owned: number[], count: number, random: () => number = Math.random): number[] {
  // Without an account the app deals only who it has inside, so it works with no signal.
  const left = firstThirty.filter((f) => !owned.includes(f.tokenId));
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
