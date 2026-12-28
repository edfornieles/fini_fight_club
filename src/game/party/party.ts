/**
 * The three small games two friends play from one link: what they say to each other, and one player's side of a game.
 * The page and a Finiboo playing by itself both use `Player`, so a thumb and a Finiboo follow the same rules.
 */
import { numberFrom } from "../../live/room";
import { rarityForFini } from "../../lib/packRarity";
import { rate, statsOf, type Stat, type Stats } from "../../world/cards";
import { createRng, type RNG } from "../rng";
import { roster } from "../run/roster";
import { autoHide, autoPick, berryScore, HIDE_TIME, PICK_TIME, smells, stageOf, type Round, type Stage } from "./berries";
import { autoHold, CHESTNUTS, chestnutScore, fuses, gathered, LEAST, toss, type Holds, type Toss } from "./chestnut";
import { autoCreep, creep, creptBest, naps, newCreeper, sleeper, TIME, type Creeper, type Crept, type Nap } from "./statues";

export const PARTY = {
  statues: { name: "Statues", goal: "Creep up behind Medusa. Freeze when she turns round.", minutes: 1, asks: { wits: 1 } },
  chestnut: { name: "Hot chestnut", goal: "Hold it for points. Pass it before it pops.", minutes: 1, asks: { luck: 1 } },
  berries: { name: "Bluff berries", goal: "Make them pick the sour one.", minutes: 1, asks: { luck: 1, wits: 1 } },
} as const satisfies Record<string, { name: string; goal: string; minutes: number; asks: Partial<Stats> }>;
export type PartyKind = keyof typeof PARTY;
export const partyKinds = Object.keys(PARTY) as PartyKind[];
/** What a Finiboo playing by itself is good or bad at, in words. */
export const suits = (kind: PartyKind) => (Object.keys(PARTY[kind].asks) as Stat[]).join(" and ");

export type PartyPlay = {
  /** Which Finiboo plays. */
  who: number;
  ready: boolean;
  /** It plays by itself, from the numbers on its card. */
  auto?: boolean;
  creep?: Crept & { t: number; caught: number; over?: boolean };
  holds?: Holds;
  rounds?: Round[];
};
export const freshParty = (who: number): PartyPlay => ({ who, ready: false });

const num = (n: unknown, most: number) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= most;
const one = (n: unknown) => n === undefined || n === 0 || n === 1 || n === 2;
export function isPartyPlay(x: unknown): x is PartyPlay {
  const p = x as PartyPlay;
  return (
    !!p && roster.some((f) => f.tokenId === p.who) && typeof p.ready === "boolean" && (p.auto === undefined || typeof p.auto === "boolean") &&
    (p.creep === undefined || (!!p.creep && num(p.creep.t, 999) && num(p.creep.far, 100) && num(p.creep.caught, 999) && (p.creep.done === undefined || num(p.creep.done, 999)))) &&
    (p.holds === undefined || (Array.isArray(p.holds) && p.holds.length <= CHESTNUTS && p.holds.every((h) => Array.isArray(h) && h.length < 60 && h.every((n) => num(n, 60) && n > 0)))) &&
    (p.rounds === undefined || (Array.isArray(p.rounds) && p.rounds.length < 12 && p.rounds.every((r) => !!r && one(r.wave) && one(r.pick) && one(r.sour) && one(r.sweet))))
  );
}

/** Three, two, one. */
export const COUNT = 3;
/** Long enough to see what happened before the next one. */
const PAUSE = 2.6;
export type Thumb = { /** Held down. */ hold: boolean; /** Pressed since last time. */ tap: boolean; /** Which berry. */ berry?: number };
export type Winner = "you" | "them" | "draw";

const skill = (who: number, kind: PartyKind) => {
  const f = roster.find((x) => x.tokenId === who)!;
  // Most numbers lie between 20 and 80, so spread them out.
  return Math.max(0, Math.min(1, (rate(statsOf(f, rarityForFini(f).id), PARTY[kind].asks) - 0.2) / 0.5));
};

/** One player's side of one game. Call `tick` often; it keeps `mine` up to date and says when that changed. */
export class Player {
  readonly seed: number;
  /** Seconds since both were ready. Below zero while counting down. */
  t = -COUNT;
  winner: Winner | null = null;
  creeper: Creeper = newCreeper();
  readonly naps: Nap[];
  readonly fuses: number[];
  /** Hot chestnut: the one in play, and how long this turn has lasted here. */
  n = 0;
  toss: Toss;
  turn = 0;
  /** Bluff berries. */
  round = 0;
  stage: Stage = "hide";
  /** Seconds left to choose in. */
  left = HIDE_TIME;
  sour?: number;
  private rng: RNG;
  private brain?: ReturnType<typeof autoCreep>;
  private was = -1;
  private key = "";
  private wait = 0;
  private plan: number | null = null;
  private told = -1;

  constructor(readonly kind: PartyKind, code: string, game: number, readonly first: boolean, public mine: PartyPlay, roll: () => number = Math.random) {
    this.seed = numberFrom(`${code}-${game}-${kind}`);
    this.naps = naps(this.seed);
    this.fuses = fuses(this.seed);
    this.rng = createRng(Math.floor(roll() * 2147483646) + 1);
    this.toss = toss(this.fuses[0], 0, first);
    // The page was loaded again: carry on from what was last said.
    const c = mine.creep;
    if (c) {
      this.t = c.t;
      this.creeper = { ...newCreeper(), far: c.far, caught: c.caught, done: c.done };
    }
  }
  get score(): [number, number] {
    return this.last;
  }
  private last: [number, number] = [0, 0];

  /** `now` in seconds. `theirs` is what the friend last said, `here` if they still are. True if `mine` should be said. */
  tick(now: number, theirs: PartyPlay | undefined, here: boolean, thumb: Thumb): boolean {
    const dt = this.was < 0 ? 0 : Math.min(0.25, Math.max(0, now - this.was));
    this.was = now;
    if (!this.mine.ready || !theirs?.ready || this.winner) return false;
    const before = this.t;
    // A phone that was asleep catches up here too, because the friend's clock did not stop.
    this.t += dt;
    if (this.t < 0) return false;
    if (!here) {
      this.winner = "draw";
      return false;
    }
    if (this.kind === "statues") return this.statues(Math.max(0, before), theirs, thumb);
    return this.kind === "chestnut" ? this.chestnut(dt, theirs, thumb) : this.berries(dt, theirs, thumb);
  }

  private statues(from: number, theirs: PartyPlay, thumb: Thumb): boolean {
    const him = theirs.creep, was = this.mine.creep;
    if (!was?.over) {
      this.brain ??= autoCreep(this.rng.int(1, 1e9), skill(this.mine.who, this.kind));
      const end = Math.min(TIME, him?.done ?? TIME);
      for (let t = from; t < Math.min(this.t, end); t += 1 / 60) {
        const go = this.mine.auto ? this.brain(this.naps, t) : thumb.hold;
        this.creeper = creep(this.creeper, this.naps, t, Math.min(1 / 60, this.t - t), go);
      }
      const { far, caught, done } = this.creeper, over = done !== undefined || this.t >= end;
      if (over || caught !== was?.caught || this.t - this.told > 0.2) {
        this.told = this.t;
        this.mine = { ...this.mine, creep: { t: round2(this.t), far: round2(far), caught, ...(done === undefined ? {} : { done: round2(done) }), ...(over ? { over } : {}) } };
        return true;
      }
      return false;
    }
    if (him?.over) this.winner = creptBest(was, him);
    return false;
  }
  look(t = this.t) {
    return t < 0 ? "asleep" : sleeper(this.naps, t);
  }

  private chestnut(dt: number, theirs: PartyPlay, thumb: Thumb): boolean {
    const mine = this.mine.holds ?? [];
    this.last = chestnutScore(this.fuses, this.first, mine, theirs.holds ?? []);
    const at = (n: number) => toss(this.fuses[n], n, this.first, mine[n], theirs.holds?.[n]);
    this.toss = at(this.n);
    const key = `${this.n}-${this.toss.turns}-${this.toss.popped}`;
    if (key !== this.key) {
      this.key = key;
      this.turn = 0;
      this.plan = null;
      if (this.toss.popped) this.wait = PAUSE;
    } else this.turn += dt;
    if (this.toss.popped) {
      if ((this.wait -= dt) > 0) return false;
      if (this.n + 1 < CHESTNUTS) this.n++;
      else this.winner = this.last[0] === this.last[1] ? "draw" : this.last[0] > this.last[1] ? "you" : "them";
      return false;
    }
    if (!this.toss.mine) return false;
    const fuse = this.fuses[this.n], left = fuse - this.toss.spent;
    if (this.mine.auto) this.plan ??= autoHold(this.rng.next(), this.rng.next(), skill(this.mine.who, this.kind), this.toss, fuse);
    const pass = this.mine.auto ? this.turn >= this.plan! : thumb.tap && this.turn >= LEAST;
    if (this.turn < left && !pass) return false;
    const held = Math.round(Math.min(left, this.turn) * 1000) / 1000;
    const holds = Array.from({ length: Math.max(mine.length, this.n + 1) }, (_, i) => mine[i] ?? []);
    holds[this.n] = [...holds[this.n], held];
    this.mine = { ...this.mine, holds };
    return true;
  }
  /** Points in your hands right now, from this chestnut. */
  get holding() {
    return gathered(this.toss.held[0] + (this.toss.mine && !this.toss.popped ? this.turn : 0));
  }

  private berries(dt: number, theirs: PartyPlay, thumb: Thumb): boolean {
    const mine = this.mine.rounds ?? [], r = this.round, me = mine[r] ?? {}, them = theirs.rounds?.[r] ?? {};
    const say = (more: Round) => {
      const rounds = Array.from({ length: Math.max(mine.length, r + 1) }, (_, i) => mine[i] ?? {});
      rounds[r] = { ...me, ...more };
      this.mine = { ...this.mine, rounds };
      return true;
    };
    const { score, over, played } = berryScore(mine, theirs.rounds ?? []);
    this.last = score;
    this.stage = stageOf(me, them);
    const key = `${r}-${this.stage}`;
    if (key !== this.key) {
      this.key = key;
      this.left = this.stage === "hide" ? HIDE_TIME : this.stage === "pick" ? PICK_TIME : PAUSE + 0.6;
      this.wait = 0.9 + this.rng.next() * 1.6;
    } else {
      this.left = Math.max(0, this.left - dt);
      this.wait -= dt;
    }
    const roll = () => this.rng.next(), slow = !this.left;
    if (this.stage === "hide") {
      if (me.wave !== undefined) return false;
      if ((this.mine.auto && this.wait <= 0) || slow) {
        const own = autoHide(roll);
        this.sour ??= own.sour;
        return say({ wave: own.wave, ...this.scent(theirs, roll) });
      }
      if (thumb.berry === undefined) return false;
      if (this.sour === undefined) this.sour = thumb.berry;
      else return say({ wave: thumb.berry, ...this.scent(theirs, roll) });
      return false;
    }
    if (this.stage === "pick") {
      if (me.pick === undefined) {
        const pick = (this.mine.auto && this.wait <= 0) || slow ? autoPick(roll, them.wave!, this.mine.auto ? them.sweet : undefined) : thumb.berry;
        return pick === undefined ? false : say({ pick });
      }
      // Both have chosen: now it can be told.
      if (them.pick !== undefined && me.sour === undefined) return say({ sour: (this.sour ??= autoHide(roll).sour) });
      return false;
    }
    if (this.left > 0) return false;
    if (over) this.winner = score[0] === score[1] ? "draw" : score[0] > score[1] ? "you" : "them";
    else {
      this.round = played;
      this.sour = undefined;
    }
    return false;
  }
  /** Before you tell a Finiboo's nose anything, it has to be there: only one playing by itself can smell. */
  private scent(theirs: PartyPlay, roll: () => number): Round {
    const sweet = theirs.auto ? smells(roll, skill(theirs.who, "berries"), this.sour!) : undefined;
    return sweet === undefined ? {} : { sweet };
  }
}
const round2 = (n: number) => Math.round(n * 100) / 100;
