/** What turns up between battles: three surprises, and you take one. Five kinds, so the second three
 *  always hold something new. Which come up is settled by the run's seed, so a reload changes nothing. */
import { createRng } from "../rng";
import { roster } from "../run/roster";
import { baseUnit } from "./index";
import { giveSnack, SNACK_LIST } from "./items";
import type { DojoRun, DojoUnit, Surprise } from "./types";

/** Health a picnic gives all three, and attack a fallen star gives one, until the cup ends. */
export const PICNIC_HP = 2;
export const STAR_ATK = 2;

/** These are for one of your three, so you say who. */
export const needsOne = (s: Surprise) => s.kind === "mega" || s.kind === "star" || s.kind === "friend";

/** The strongest of the three just fought, at least as strong as the day you would have met them fresh. */
function newFriend(rival: DojoUnit[], known: number[]): DojoUnit | null {
  const best = rival.filter((u) => !known.includes(u.tokenId) && !u.rule).sort((a, b) => b.atk * b.hp - a.atk * a.hp)[0];
  const f = best && roster.find((x) => x.tokenId === best.tokenId);
  if (!f) return null;
  const fresh = baseUnit(f);
  return { ...fresh, atk: Math.max(fresh.atk, best.atk), hp: Math.max(fresh.hp, best.hp), move: best.move, guest: true };
}

const KINDS: Surprise["kind"][] = ["snack", "mega", "star", "picnic", "friend"];

export function offerFor(run: DojoRun, team: DojoUnit[]): Surprise[] {
  const rng = createRng(run.seed ^ 0x2b1d);
  // One friend a cup, so there is only ever one of yours resting.
  const unit = run.resting ? null : newFriend(run.rival, team.map((u) => u.tokenId));
  const seen = run.seen ?? [];
  return KINDS.filter((kind) => kind !== "friend" || unit)
    .map((kind) => ({ kind, at: rng.next() + Number(seen.includes(kind)) }))
    .sort((a, b) => a.at - b.at)
    .slice(0, 3)
    .map(({ kind }) => (kind === "snack" ? { kind, snack: rng.pick(SNACK_LIST).id } : kind === "friend" ? { kind, unit: unit! } : { kind }));
}

export function takeSurprise(run: DojoRun, index: number, target?: number): DojoRun | null {
  const s = run.offer?.[index];
  if (!s) return null;
  const one = target === undefined ? undefined : run.team[target];
  if (needsOne(s) && (!one || (s.kind === "friend" && run.resting))) return null;
  const rest = { ...run, offer: undefined };
  const change = (to: (u: DojoUnit) => DojoUnit) => run.team.map((u, i) => (i === target ? to(u) : u));
  if (s.kind === "snack") return { ...rest, bag: [...run.bag, s.snack] };
  if (s.kind === "picnic") return { ...rest, team: run.team.map((u) => ({ ...u, hp: u.hp + PICNIC_HP })) };
  if (s.kind === "mega") return { ...rest, team: change((u) => ({ ...u, charged: true })) };
  if (s.kind === "star") return { ...rest, team: change((u) => ({ ...u, atk: u.atk + STAR_ATK })) };
  // The new friend takes over the snack, as if handed it.
  const held = one!.held;
  return {
    ...rest,
    team: change(() => (held ? giveSnack(s.unit, held)!.unit : s.unit)),
    resting: one!,
  };
}

/** Your own three, whoever is standing in. They keep the XP, the trophies and the memories. */
export const yours = (run: DojoRun): DojoUnit[] => (run.resting ? run.team.map((u) => (u.guest ? run.resting! : u)) : run.team);
