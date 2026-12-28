/** The first two minutes (/meet): small pure helpers, kept apart from the page so they can be tested. */
import { roster, type Fini } from "./run/roster";

const byId = new Map<number, Fini>(roster.map((f) => [f.tokenId, f]));

/** A first pack: five from the dealt hand, with every role in it so any favourite makes a playable team.
 *  You keep all five: one favourite, and the start of a collection. */
export const FIRST_PACK = 5;
/** Cocoa's model file comes out in pieces. Not someone's first impression, until it is repaired. */
export const BROKEN = 1020;
export function firstPack(hand: number[]): number[] {
  const known = hand.filter((id) => byId.has(id) && id !== BROKEN);
  const sure = (["tank", "striker", "healer"] as const).flatMap((r) => known.filter((id) => byId.get(id)!.role === r).slice(0, 1));
  return [...sure, ...known.filter((id) => !sure.includes(id))].slice(0, FIRST_PACK).sort((a, b) => known.indexOf(a) - known.indexOf(b));
}

/** The games need three Finis. Two friends come along from the same pack, one of each other role if possible. */
export function friendsFor(bud: number, hand: number[]): number[] {
  const others = hand.filter((id) => id !== bud && byId.has(id));
  const roles = new Set([byId.get(bud)?.role]);
  const out: number[] = [];
  for (const id of others) {
    const role = byId.get(id)!.role;
    if (out.length < 2 && !roles.has(role)) {
      roles.add(role);
      out.push(id);
    }
  }
  for (const id of others) if (out.length < 2 && !out.includes(id)) out.push(id);
  return out;
}

/** The sources answer in words, not error codes, when a team or town can't be found or reached. */
export const linkFailed = (headline: string | null) => /^couldn't/i.test(headline ?? "");
