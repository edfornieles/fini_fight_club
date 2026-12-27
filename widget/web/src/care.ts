/** Looking after them. The rules are the shared ones in src/world/home.ts, the same as fini.boo. This phone's copy lives
 *  in the saved game, and stars go straight to this phone's own balance unless it belongs to an account (member.ts). */
import { type Act, closeness, favouriteFood, FEEDS_A_DAY, feedsLeft, giftNow, type Home, jobsFor, dayOf, type Outcome } from "../../../src/world/home";
import { act as keep, type Kept, shown } from "../../../src/world/homeSync";
import { MAX_ENERGY, energyNow, PANTRY_SNACKS, type SnackKind } from "../../../src/game/energy";
import { clock } from "./clock";
import { useGame } from "./game";
import type { Done } from "./native";

export type Treat = SnackKind;
export { closeness, favouriteFood, giftNow, jobsFor };

const seen = new WeakMap<Kept, Home>();
/** How things stand, with this phone's own news on top. */
export function homeOf(kept: Kept): Home {
  let h = seen.get(kept);
  if (!h) seen.set(kept, (h = shown(kept)));
  return h;
}
export const owedStars = (kept: Kept) => homeOf(kept).owed.reduce((n, o) => n + o.amount, 0);
/** What you can spend. Stars on their way to the account already count. */
export const starsOf = (s: { stars: number; kept: Kept }) => s.stars + owedStars(s.kept);

const heard = new Set<() => void>();
/** Called after anything happens, so the account can be told. */
export const onAct = (f: () => void) => { heard.add(f); return () => void heard.delete(f); };

export function act(what: Act, at = clock().getTime()): Outcome {
  const g = useGame.getState();
  let { kept, outcome } = keep(g.kept, what, at), { stars } = g;
  if (!outcome.ok) return outcome;
  const { owed } = homeOf(kept);
  if (!kept.joined && owed.length) {
    stars += owed.reduce((n, o) => n + o.amount, 0);
    kept = keep(kept, { do: "paid", ids: owed.map((o) => o.id) }, at).kept;
  }
  g.set({ kept, stars });
  heard.forEach((f) => f());
  return outcome;
}

export const hungry = (h: Home, fini: number, at = clock().getTime()) => feedsLeft(h, fini, at) > 0 || energyNow(h.energy[fini], at) < MAX_ENERGY;
/** 0 to 5, for chat and the tip under the snacks. */
export const fullness = (h: Home, fini: number, at = clock().getTime()) => (hungry(h, fini, at) ? 1 + (FEEDS_A_DAY - feedsLeft(h, fini, at)) : 5);
/** The treats you have, what this one loves first. */
export const treatsFor = (h: Home, fini: number): Treat[] =>
  (Object.keys(PANTRY_SNACKS) as Treat[]).filter((t) => h.treats[t]).sort((a, b) => Number(b === favouriteFood(fini)) - Number(a === favouriteFood(fini)) || h.treats[b]! - h.treats[a]!);
/** A picnic is for everyone at home, three at most. */
export function feed(fini: number, treat: Treat): Outcome {
  if (treat !== "picnic") return act({ do: "feed", fini, treat });
  return act({ do: "picnic", finis: [fini, ...useGame.getState().finis.filter((f) => f !== fini)].slice(0, 3) });
}

/** What the widget may do by itself while the app is shut (Care.java): what's in the cupboard, and who has had what today. */
export function larder(finis: number[], kept: Kept) {
  const h = homeOf(kept);
  return { day: h.today.day, treats: Object.fromEntries(Object.entries(h.treats).filter(([t, n]) => n && !PANTRY_SNACKS[t as Treat].team)), loves: Object.fromEntries(finis.map((f) => [f, favouriteFood(f)])), fed: h.today.fed };
}
/** Pats and snacks given on the home screen since the app was last open. */
export function catchUp(done: Done[]) {
  for (const d of done) act(d.do === "feed" ? { do: "feed", fini: d.fini, treat: d.treat as Treat } : { do: "cuddle", fini: d.fini }, d.at);
}

export const today = () => dayOf(clock().getTime());
