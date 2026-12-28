/** A battle between two people at once. Both phones work it out for themselves from the same few facts. */
import { createRng } from "../rng";
import { roster } from "../run/roster";
import { numberFrom } from "../../live/room";
import { baseUnit, giveSnack, resolveDojoBattle, SNACK_LIST, type BigMove, type DojoBattleResult, type DojoRun, type DojoUnit, type SnackId } from "./index";
import type { Tier } from "./ladder";

/** One of the three: who, and the snack they carry. Strength and health are worked out here, never sent. */
export type LiveRow = [tokenId: number, snack: SnackId | null];

export type LivePlay = {
  ready: boolean;
  /** The order and the snacks: said only once the other is ready too, so nobody can peek. */
  order?: LiveRow[];
  luck?: number;
  /** The last moment of the battle this phone is ready to show. */
  at: number;
  move?: BigMove;
  /** Lost the other one, and is finishing the battle without them. */
  alone?: true;
};
/** A battle under way, kept whole even once the friend has moved on to the next. */
export type Bout = { first: boolean; mine: LiveRow[]; theirs: LiveRow[]; seed: number; move?: BigMove; theirMove?: BigMove };

const isRow = (x: unknown): x is LiveRow =>
  Array.isArray(x) && x.length === 2 && roster.some((f) => f.tokenId === x[0]) && (x[1] === null || SNACK_LIST.some((s) => s.id === x[1]));
const isMove = (x: unknown): x is BigMove => {
  const m = x as BigMove;
  return !!m && (m.kind === "block" || m.kind === "strike") && Number.isInteger(m.after) && m.after >= 0;
};
const threeOf = (ids: unknown[]) => ids.length === 3 && new Set(ids).size === 3;
/** Anyone with the link can send anything, so nothing is used before it has been looked at. */
export function isLivePlay(x: unknown): x is LivePlay {
  const p = x as LivePlay;
  return (
    !!p && Number.isInteger(p.at) && typeof p.ready === "boolean" &&
    (p.order === undefined || (Array.isArray(p.order) && p.order.every(isRow) && threeOf(p.order.map((r) => r[0])) && Number.isInteger(p.luck))) &&
    (p.move === undefined || isMove(p.move))
  );
}

/** Where a battle is fought and the snacks both get for it: the same for the two of them, new each time. */
export function liveDeal(code: string, game: number): { tier: Tier; bag: SnackId[] } {
  const rng = createRng(numberFrom(`${code}-${game}`));
  const tiers: Tier[] = ["meadow", "sunset", "moonlit"];
  const snacks = SNACK_LIST.map((s) => s.id);
  return {
    tier: tiers[(numberFrom(code) + game) % tiers.length],
    bag: [0, 1, 2].map(() => snacks.splice(rng.int(0, snacks.length - 1), 1)[0]),
  };
}
/** Everyone starts level, whatever theirs have learned in cups. */
export const liveUnit = (tokenId: number, name?: string): DojoUnit => baseUnit(roster.find((f) => f.tokenId === tokenId)!, name);
const lineUp = (rows: LiveRow[]) =>
  rows.map(([id, snack]) => {
    const unit = liveUnit(id);
    return (snack && giveSnack(unit, snack)?.unit) || unit;
  });
export const rowsOf = (team: DojoUnit[]): LiveRow[] => team.map((u) => [u.tokenId, u.held]);

/** The other side of the same battle. */
export function mirrored(battle: DojoBattleResult): DojoBattleResult {
  const over = <T extends "you" | "them">(side: T) => (side === "you" ? "them" : "you") as "you" | "them";
  const frames = battle.frames.map((f) => ({
    ...f,
    you: f.them,
    them: f.you,
    hits: f.hits.map((h) => ({ ...h, targetSide: over(h.targetSide) })),
    uses: f.uses?.map((u) => ({ ...u, side: over(u.side) })),
    ...(f.entrants && { entrants: f.entrants.map((e) => ({ ...e, side: over(e.side) })) }),
    ...(f.teamUp && { teamUp: { ...f.teamUp, side: over(f.teamUp.side) } }),
  }));
  return { ...battle, frames, outcome: battle.outcome === "draw" ? "draw" : over(battle.outcome) };
}

/** Always worked out from the same side, so both phones get the very same battle, then turned round for the other. */
export function liveBattle(b: Bout): DojoBattleResult {
  const [one, two] = b.first ? [b.mine, b.theirs] : [b.theirs, b.mine];
  const [oneMove, twoMove] = b.first ? [b.move, b.theirMove] : [b.theirMove, b.move];
  const seen = resolveDojoBattle(lineUp(one), lineUp(two), b.seed, oneMove, twoMove);
  const battle = b.first ? seen : mirrored(seen);
  return {
    ...battle,
    // These two are written for a cup.
    grade: undefined,
    summary: battle.outcome === "you" ? "You won!" : battle.outcome === "them" ? "They won." : "A draw.",
  };
}
/** The same luck on both phones, and neither could have picked it. */
export const seedFrom = (a: number, b: number) => numberFrom(`${(a ^ b) >>> 0}`) % 2147483647 || 1;

/** Getting ready for one, in the order you left your three in. */
export function liveCamp(code: string, game: number, rows: LiveRow[]): DojoRun {
  const { tier, bag } = liveDeal(code, game);
  const used = rows.map((r) => r[1]);
  return { seed: 1, round: 1, hearts: 1, wins: 0, tier, bag: bag.filter((s) => !used.includes(s)), phase: "camp", team: lineUp(rows), rival: [], rivalLabel: "Your friend" };
}
export const liveFight = (camp: DojoRun, bout: Bout, battle: DojoBattleResult): DojoRun =>
  ({ ...camp, phase: "battle", team: lineUp(bout.mine), rival: lineUp(bout.theirs), battle, big: bout.move });

export type LiveNow = {
  mine: LivePlay;
  /** Nothing once they have gone on to the next game. */
  theirs?: LivePlay;
  here: boolean;
  first: boolean;
  bout: Bout | null;
};
/** What this phone does next about whatever has just been heard. Nothing, most of the time. */
export function liveNext({ mine, theirs, here, first, bout }: LiveNow, order: LiveRow[], luck: () => number): { say?: Partial<LivePlay>; bout?: Bout } {
  if (mine.alone) return {};
  if (bout) {
    if (!here || theirs?.alone) return { say: { alone: true } };
    return theirs?.move && !bout.theirMove ? { bout: { ...bout, theirMove: theirs.move } } : {};
  }
  if (!theirs || !here || !mine.ready) return {};
  if (mine.order && theirs.order) return { bout: { first, mine: mine.order, theirs: theirs.order, seed: seedFrom(mine.luck!, theirs.luck!) } };
  return theirs.ready && !mine.order ? { say: { order, luck: luck() } } : {};
}
export const freshBattle = (): LivePlay => ({ ready: false, at: 0 });
/** Neither phone runs ahead: the next moment shows once both have finished this one. */
export const mayShow = (at: number, { mine, theirs }: Pick<LiveNow, "mine" | "theirs">) => mine.at >= at && (!!mine.alone || !theirs || theirs.at >= at);
