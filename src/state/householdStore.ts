/** Who lives with you, and since when, so that a new one is noticed however it came: a pack, a swap, or the app.
 *  It only has to be told apart from the ones who were here before, so it stays on this device. */
import { serverOwnsCards, useAccount } from "./accountStore";
import { feelingFor, NEW_FOR, pastWith } from "../world/household";

/** When each one came. 0: before anyone was keeping count, or in the first pack, so never news. */
export type House = Record<number, number>;
const key = (o: string) => `fini.account.${o}.household`;
export function houseOf(owner = useAccount.getState().id): House | null {
  try { const v = JSON.parse(localStorage.getItem(key(owner ?? "guest")) ?? "null"); return v && typeof v === "object" && !Array.isArray(v) ? v : null; } catch { return null; }
}
/** More than two packs at once is an account being joined up, not somebody arriving. */
const MANY = 6;
export function settleIn(before: House | null, cards: readonly number[], now: number): House {
  const fresh = cards.filter((id) => before?.[id] === undefined), at = !before || fresh.length > MANY ? 0 : now;
  return Object.fromEntries(cards.map((id) => [id, before?.[id] ?? at]));
}
function look() {
  const { id, email, starters, bench } = useAccount.getState();
  if (id && !starters && !email) try { localStorage.removeItem(key(id)); } catch { /* blocked */ }
  // Until the account's own cards have come, a new device would take them all for new arrivals.
  if (!id || !starters || (email && !serverOwnsCards(id))) return;
  const before = houseOf(id), cards = [...starters, ...bench];
  if (before && cards.length === Object.keys(before).length && cards.every((c) => before[c] !== undefined)) return;
  try { localStorage.setItem(key(id), JSON.stringify(settleIn(before, cards, Date.now()))); } catch { /* blocked: nobody is ever new */ }
}
useAccount.subscribe(look);
look();

/** The latest to come, and of a whole pack the one it feels most about, while that's still news, leaving out whoever is being asked. */
export function newcomer(house: House | null, me: number, now: number): { id: number; at: number } | null {
  if (!house || house[me] === undefined) return null;
  const came = Object.entries(house).map(([id, at]) => ({ id: Number(id), at })).filter((x) => x.id !== me && x.at > house[me] && now - x.at < NEW_FOR);
  const minds = (x: { id: number }) => (pastWith(me, x.id) ? 2 : feelingFor(me, x.id) === "jealous" ? 1 : 0);
  return came.sort((a, b) => b.at - a.at || minds(b) - minds(a))[0] ?? null;
}
