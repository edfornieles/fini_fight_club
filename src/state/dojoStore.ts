import { newNames } from "../lib/newNames";
import { cupPrize } from "../game/dojo/cupPrize";
import { packFor, SOUVENIRS, yours } from "../game/dojo";
import { battleStats } from "../game/dojo/stats";
import { completedGhosts, type GhostRow } from "../game/dojo/ghosts";
import type { Tier } from "../game/dojo/ladder";
import { addBattle, addRace, currentLeague, type LeagueState } from "../game/dojo/league";
import { countGame, nextShare, shareOf, type GamesPaid } from "../game/fullPay";
import { create } from "zustand";
import { useAccount } from "./accountStore";
import { atHome } from "./homeStore";
import type { DailyGo } from "../game/dojo/daily";
import type { TeamUpId } from "../game/dojo/teamups";
import type { Track } from "../game/rally/course";
import { afterBattle, afterRace, beatenBy, type Rivals } from "../game/rivals";
import type { DojoCareer, DojoRun } from "../game/dojo/types";

type Journal = DojoCareer & {
  cup: DojoRun | null;
  tierWins: Partial<Record<Tier, number>>;
  cupsByToken: Record<number, number>;
  pendingGhosts: GhostRow[];
  ownGhostIds: string[];
  resting: Record<string, DojoRun>;
  bonds: Record<number, number>;
  friends: { label: string; code: string }[];
  /** Team-ups found so far, and who did each one first. */
  teamUps: Partial<Record<TeamUpId, [number, number]>>;
  /** The latest cup of the day you began. */
  daily?: DailyGo;
  /** Per Fini, across every battle: fought, won, knockouts, damage, best hit, Megas, times knocked out. */
  record: Record<number, FiniRecord>;
  /** Newest first. */
  history: BattleLog[];
  /** Races, newest first. */
  races: RaceLog[];
  /** Who has beaten each of yours, and whether it got its own back. */
  rivals?: Rivals;
  /** How many cups and races have been paid today. */
  paid?: GamesPaid;
  /** This week's league season. */
  league?: LeagueState;
};
export interface FiniRecord { fought: number; won: number; knockouts: number; damage: number; best: number; megas: number; fainted: number }
export interface BattleLog { at: number; outcome: "you" | "them" | "draw"; rival: string; round: number; star: number; ids: number[]; ko: Record<number, number>; /** For each of yours, who beat it, or who it beat. */ by?: Record<number, number> }
export interface RaceLog { at: number; fini: number; track: Track; cup: number; place: number; time: number; /** Whoever finished just ahead of it, or second when it won. */ by?: number }
const emptyRecord = (): FiniRecord => ({ fought: 0, won: 0, knockouts: 0, damage: 0, best: 0, megas: 0, fainted: 0 });
export const recordFor = (j: { record?: Record<number, FiniRecord> }, id: number) => ({ ...emptyRecord(), ...j.record?.[id] });
const blank = (): Journal => ({
  tierWins: {},
  cupsByToken: {},
  pendingGhosts: [],
  ownGhostIds: [],
  matchesWon: 0,
  matchesLost: 0,
  cupsWon: 0,
  souvenirs: [],
  xpByToken: {},
  starsByToken: {},
  bonds: {},
  friends: [],
  teamUps: {},
  record: {},
  history: [],
  races: [],
  cup: null,
  resting: {},
});
export const squadKey = (run: DojoRun) =>
  yours(run)
    .map((x) => x.tokenId)
    .sort((a, b) => a - b)
    .join("-");
const accountId = () => useAccount.getState().id ?? "guest";
const key = (id: string) => "fini.dojo.v2." + id;
export function readJournal(id: string): Journal {
  try {
    const raw = newNames(localStorage.getItem(key(id)));
    // The original save had no account identifier. Keep it on the device guest.
    const data = raw
      ? JSON.parse(raw)
      : id === "guest"
        ? JSON.parse(localStorage.getItem("fini.dojo.career.v1") ?? "null")?.state
        : null;
    const journal = { ...blank(), ...data };
    if (!data?.tierWins && journal.cupsWon) journal.tierWins = { meadow: journal.cupsWon };
    // Cups begun when snacks were bought between rounds carry on with a full bag.
    const withBag = (run: DojoRun): DojoRun => (Array.isArray(run.bag) || run.team?.length !== 3 ? run : { ...run, bag: packFor(run.team) });
    if (journal.cup) journal.cup = withBag(journal.cup);
    journal.resting = Object.fromEntries(Object.entries(journal.resting as Record<string, DojoRun>).map(([k, r]) => [k, withBag(r)]));
    const cup = journal.cup;
    if (
      cup &&
      (cup.team?.length !== 3 ||
        cup.rival?.length !== 3 ||
        (cup.phase === "battle" && !cup.battle?.frames?.length))
    )
      journal.cup = null;
    return journal;
  } catch {
    return blank();
  }
}
export function bondTitle(n: number) {
  return n >= 12 ? "Soulmates" : n >= 5 ? "Best friends" : n >= 2 ? "Buddies" : "New pals";
}
/** What a cup's battles pay: settled by its first one, or else what a game begun now would. */
export const shareFor = (run: DojoRun, paid?: GamesPaid) => run.share ?? nextShare(paid);
/** Stars for a battle, and for the cup when this one won it. */
export function starsForBattle(run: DojoRun, share = 1): number {
  const outcome = run.battle?.outcome;
  let total = outcome === "you" ? 25 : outcome === "draw" ? 10 : 5;
  const grade = run.battle?.grade?.letter;
  if (grade === "S") total += 15;
  else if (grade === "A") total += 8;
  return shareOf(total, share) + (run.phase === "won" ? shareOf(cupPrize(run.tier, run.seed).stars, share) : 0);
}
/** Of those it has beaten, whoever had beaten it before. Otherwise the first. */
const scoreWith = (s: Journal, fini: number, beaten: readonly number[]) => beaten.find((r) => { const x = s.rivals?.[fini]?.[r]; return x && x.lost > x.won; }) ?? beaten[0];
export function award(s: Journal, run: DojoRun): Journal {
  const battle = run.battle!;
  const { outcome } = battle;
  const xpByToken = { ...s.xpByToken },
    starsByToken = { ...s.starsByToken },
    bonds = { ...s.bonds };
  const cupsByToken = { ...s.cupsByToken },
    tierWins = { ...s.tierWins };
  const tier = run.tier ?? "meadow";
  // Someone resting while a friend stands in still shares in it all.
  const team = yours(run);
  if (run.phase === "won") tierWins[tier] = (tierWins[tier] ?? 0) + 1;
  for (const u of team) {
    if (run.phase === "won") cupsByToken[u.tokenId] = (cupsByToken[u.tokenId] ?? 0) + 1;
    const id = u.tokenId;
    xpByToken[id] = (xpByToken[id] ?? 0) + (outcome === "you" ? 30 : outcome === "draw" ? 15 : 10);
    bonds[id] = (bonds[id] ?? 0) + 1;
  }
  const record = { ...s.record };
  const stats = battleStats(battle);
  const ko: Record<number, number> = {};
  for (const u of team) {
    const b = stats[u.name];
    if (!b) continue;
    const r = recordFor(s, u.tokenId);
    ko[u.tokenId] = b.knockouts;
    record[u.tokenId] = {
      fought: r.fought + Number(b.fought),
      won: r.won + Number(b.fought && outcome === "you"),
      knockouts: r.knockouts + b.knockouts,
      damage: r.damage + b.damage,
      best: Math.max(r.best, b.best),
      megas: r.megas + b.megas,
      fainted: r.fainted + Number(b.fainted),
    };
  }
  const star = run.team[battle.mvpIndex];
  const id = (star.guest ? team.reduce((a, b) => ((stats[b.name]?.damage ?? 0) > (stats[a.name]?.damage ?? 0) ? b : a)) : star).tokenId;
  const log: BattleLog = { at: Date.now(), outcome, rival: run.rivalLabel, round: run.round, star: id, ids: team.map((u) => u.tokenId), ko, by: Object.fromEntries(team.flatMap((u) => {
    const who = outcome === "them" ? beatenBy(run, u.name) : outcome === "you" ? scoreWith(s, u.tokenId, battle.frames?.[0]?.them.map((r) => r.tokenId) ?? []) : undefined;
    return who && who !== u.tokenId ? [[u.tokenId, who]] : [];
  })) };
  starsByToken[id] = (starsByToken[id] ?? 0) + 1;
  const prize = run.phase === "won" && run.rewardSouvenir?.id;
  return {
    ...s,
    matchesWon: s.matchesWon + Number(outcome === "you"),
    matchesLost: s.matchesLost + Number(outcome === "them"),
    cupsWon: s.cupsWon + Number(run.phase === "won"),
    tierWins,
    cupsByToken,
    xpByToken,
    starsByToken,
    bonds,
    record,
    rivals: afterBattle(s.rivals ?? {}, run, team, log.at),
    history: [log, ...(s.history ?? [])].slice(0, 12),
    league: addBattle(currentLeague(s.league), outcome, tier, run.phase === "won", Date.now(), Object.fromEntries(team.map((u) => [u.tokenId, stats[u.name]?.damage ?? 0]))),
    souvenirs: prize && !s.souvenirs.includes(prize) ? [...s.souvenirs, prize] : s.souvenirs,
  };
}

/** `order`: everyone in it, first to last. A race counts for its driver as a battle does for a team: experience, closeness and points for the week. */
export function awardRace(s: Journal, run: RaceLog, order: readonly number[] = []): Journal {
  const id = run.fini, at = order.indexOf(id), by = at > 0 ? order[at - 1] : scoreWith(s, id, order.slice(1)), race: RaceLog = at >= 0 && by ? { ...run, by } : run;
  return {
    ...s,
    xpByToken: { ...s.xpByToken, [id]: (s.xpByToken[id] ?? 0) + (race.place === 1 ? 30 : race.place <= 3 ? 15 : 10) },
    bonds: { ...s.bonds, [id]: (s.bonds[id] ?? 0) + 1 },
    rivals: afterRace(s.rivals ?? {}, id, order, race.at, race.track),
    races: [race, ...(s.races ?? [])].slice(0, 12),
    league: addRace(currentLeague(s.league, race.at), race.place, race.cup, race.at),
  };
}

type Store = Journal & {
  owner: string;
  unsaved: boolean;
  save: (patch: Partial<Journal>) => void;
  recordBattleResult: (run: DojoRun, next?: DojoRun) => void;
  /** Writes a finished race down and returns the week's points it earned. */
  recordRace: (race: RaceLog, order?: readonly number[]) => number;
  /** Counts a finished race towards today's and returns the share of its Stars it pays. */
  payRace: () => number;
};
export const useDojoCareer = create<Store>((set, get) => ({
  owner: accountId(),
  unsaved: false,
  ...readJournal(accountId()),
  save: (patch) => {
    const { owner, unsaved, save, recordBattleResult, recordRace, payRace, ...current } = get();
    if (owner !== accountId()) return;
    const data = { ...current, ...patch };
    let failed = false;
    try {
      localStorage.setItem(key(owner), JSON.stringify(data));
    } catch {
      failed = true;
    }
    set({ ...data, unsaved: failed });
  },
  recordRace: (race, order) => {
    const { owner, unsaved, save, recordBattleResult, recordRace, payRace, ...current } = get();
    if (owner !== accountId()) return 0;
    const next = awardRace(current, race, order), before = currentLeague(current.league, race.at).points;
    save(next);
    atHome({ do: "fought", bonds: { [race.fini]: 1 } });
    return next.league!.points - before;
  },
  payRace: () => {
    const { owner, paid, save } = get();
    if (owner !== accountId()) return 0;
    save({ paid: countGame(paid) });
    return nextShare(paid);
  },
  recordBattleResult: (run, next) => {
    const { owner, unsaved, save, recordBattleResult, recordRace, payRace, ...current } = get();
    if (owner !== accountId() || !run.battle || (next && current.cup !== run)) return;
    // The reward and the next camp share one write, so reload cannot claim twice.
    // Award a new decoration until the shelf is full.
    if (next?.phase === "won" && next.rewardSouvenir && current.souvenirs.includes(next.rewardSouvenir.id)) {
      const fresh = SOUVENIRS.filter((x) => !current.souvenirs.includes(x.id));
      if (fresh.length) next = { ...next, rewardSouvenir: fresh[next.seed % fresh.length] };
    }
    const share = shareFor(run, current.paid), begun = run.share !== undefined;
    const scoredRun: DojoRun = next ? { ...run, phase: next.phase, rewardSouvenir: next.rewardSouvenir } : run;
    const progress = award(current, scoredRun), stars = starsForBattle(scoredRun, share);
    // A cup begun before these were added up has no honest total.
    if (next) next = { ...next, share, ...(begun && run.earned === undefined ? {} : { earned: (run.earned ?? 0) + stars }) };
    useAccount.getState().addStars(stars);
    atHome({ do: "fought", bonds: Object.fromEntries(yours(run).map((u) => [u.tokenId, 1])) });
    const rows = next ? completedGhosts(next, owner) : [];
    save({
      ...progress,
      paid: begun ? current.paid : countGame(current.paid),
      cup: next ?? current.cup,
      pendingGhosts: rows.length ? [...current.pendingGhosts, ...rows] : current.pendingGhosts,
      ownGhostIds: [...current.ownGhostIds, ...rows.map((r) => r.id)].slice(-500),
    });
  },
}));
useAccount.subscribe(() => {
  const owner = accountId();
  if (owner !== useDojoCareer.getState().owner)
    useDojoCareer.setState({ ...readJournal(owner), owner, unsaved: false });
});
