import { createRng, type RNG } from "../rng";
import { resolveBattle } from "./battle";
import { firstThirty, roster, skill, treats, level, type Treat, type Fini } from "./roster";
export * from "./roster";

export type Offer = { item: Fini | Treat; frozen: boolean; free?: boolean };
export const plans = {
  guard: ["Guard", "Shield the first unprotected Finiboo"],
  rally: ["Rally", "Everyone gets +1 attack"],
  flank: ["Flank", "Reverse the rival line"],
} as const;
export type Plan = keyof typeof plans;
export const ACTIVE_SLOTS = 3;
export const RESERVE_SLOT = ACTIVE_SLOTS;
export const guardTarget = (team: (Fini | null)[]) =>
  team.slice(0, ACTIVE_SLOTS).find((f) => f && !f.shield && skill(f) !== "LINK-tank");
export const careerLevel = (xp: number) => 1 + Math.floor(xp / 100);
export type Run = {
  xp: Record<number, number>;
  ghost: Fini[];
  plan: Plan;
  phase: "shop" | "battle" | "won" | "lost";
  seed: number;
  turn: number;
  lives: number;
  trophies: number;
  gold: number;
  streak: number;
  slots: (Fini | null)[];
  shop: (Offer | null)[];
  preview: Fini | null;
  battle?: ReturnType<typeof resolveBattle>;
};
export type Action =
  | { type: "plan"; plan: Plan }
  | { type: "refresh" | "fight" | "continue" }
  | { type: "freeze" | "sell"; i: number }
  | { type: "buy" | "swap" | "merge"; i: number; to: number };
export const tierAt = (turn: number) => Math.min(6, Math.ceil(turn / 2));
const wildCount = (turn: number) => 3 + Number(turn >= 5) + Number(turn >= 9);
const atTier = (tier: number) => firstThirty.filter((f) => f.tier === tier);
const active = (r: Run) => r.slots.slice(0, ACTIVE_SLOTS).filter((x): x is Fini => !!x);
const nextSeed = (rng: RNG) => rng.int(1, 2147483647);
const roles = ["tank", "striker", "healer"];
/** An owned Fini starts every run with tier 1 stats, whatever tier it sells at. */
function starter(f: Fini): Fini {
  return { ...f, atk: f.atk - f.tier + 1, hp: f.hp - f.tier + 1, tier: 1, owned: true };
}
/** `chosen` are the player's own three; without them, one of each role is drawn. */
export function newRun(seed: number, previous?: Run, chosen?: number[] | null): Run {
  const rng = createRng(seed);
  const ids = chosen ?? previous?.slots.flatMap((f) => (f?.owned ? [f.tokenId] : [])) ?? [];
  const owned = roster
    .filter((f) => ids.includes(f.tokenId))
    .sort((a, b) => roles.indexOf(a.role) - roles.indexOf(b.role));
  const starters = (
    owned.length === 3 ? owned : roles.map((role) => rng.pick(atTier(1).filter((f) => f.role === role)))
  ).map(starter);
  const r: Run = {
    seed,
    plan: "rally",
    ghost: ghostTeam(1, createRng(seed ^ 0xabcd)),
    xp: previous?.xp ?? {},
    turn: 1,
    phase: "shop",
    lives: 5,
    trophies: 0,
    gold: 10,
    streak: 0,
    slots: [...starters, null],
    shop: [],
    preview: null,
  };
  roll(r, rng);
  return r;
}
function roll(r: Run, rng: RNG, previousTurn = r.turn) {
  const tier = tierAt(r.turn);
  const pool = firstThirty.filter((f) => f.tier <= tier);
  const matches = pool.filter((f) => r.slots.some((x) => x?.clan === f.clan && level(x) < 3));
  const items = treats.filter((t) => t.tier <= tier);
  const n = wildCount(r.turn);
  const old = r.shop;
  // Keep treat slots aligned when another wild slot opens.
  const offers = Array.from({ length: n }, (_, i): Offer => {
    const o = old[i];
    if (o?.frozen && "clan" in o.item && !o.free) return o;
    const item = matches.length && rng.chance(0.23) ? rng.pick(matches) : rng.pick(pool);
    return { item: { ...item }, frozen: false };
  });
  for (let i = 0; i < (tier >= 2 ? 2 : 1); i++) {
    const o = old[wildCount(previousTurn) + i];
    const pinned = o?.frozen && !("clan" in o.item) ? o : null;
    offers.push(pinned ?? { item: rng.pick(items), frozen: false });
  }
  r.shop = [...offers, ...old.filter((o): o is Offer => !!o?.free)];
  r.preview = tier < 6 ? rng.pick(atTier(tier + 1)) : null;
  r.seed = nextSeed(rng);
}

export function ghostTeam(turn: number, rng: RNG) {
  const tier = tierAt(turn);
  const pool = firstThirty.filter((f) => f.tier <= tier);
  const team = Array.from({ length: ACTIVE_SLOTS }, () => ({ ...rng.pick(pool) }));
  // Calibrated from docs/design/trio-review.md (500-seed sweep): ~47% win rate
  // when scouting & adapting vs ~17-19% when locking one plan.
  const points = Math.max(0, Math.round((turn - 1) * 7.0) + rng.int(-2, 2));
  for (let i = 0; i < points; i++) rng.pick(team)[rng.chance(0.5) ? "atk" : "hp"]++;
  if (turn >= 6) rng.pick(team).shield = true;
  return team;
}
function merge(r: Run, rng: RNG, target: Fini) {
  const before = level(target);
  target.atk++;
  target.hp++;
  target.merges++;
  if (level(target) > before)
    r.shop.push({
      item: { ...rng.pick(atTier(Math.min(6, tierAt(r.turn) + 1))) },
      free: true,
      frozen: false,
    });
}
function feed(f: Fini, t: Treat) {
  switch (t.name) {
    case "Strawberry":
      f.atk++;
      f.hp++;
      break;
    case "Cookie":
      f.hp += 2;
      break;
    case "Honey":
      if (f.honey) return false;
      f.honey = true;
      break;
    case "Acorn":
      if (f.shield) return false;
      f.shield = true;
      break;
    case "Gumdrop":
      f.boost += 3;
      break;
  }
  return true;
}
export function canMerge(source: Fini, target: Fini) {
  return !source.owned && target.clan === source.clan && level(target) < 3;
}
// Illegal moves return the original state. Copy only mutable shop state,
// never the replay history or the shared roster.
export function step(state: Run, a: Action): Run {
  if (state.phase === "battle" && a.type === "continue" && state.battle) {
    const win = state.battle.outcome === "you",
      loss = state.battle.outcome === "them";
    const lives = Math.max(0, state.lives - (loss ? (state.turn >= 5 ? 2 : 1) : 0));
    const trophies = state.trophies + Number(win);
    const streak = loss ? Math.min(3, state.streak + 1) : 0;
    const r = { ...state, lives, trophies, streak };
    if (!lives || trophies >= 10) return { ...r, phase: lives ? "won" : "lost" };
    r.turn++;
    r.ghost = ghostTeam(r.turn, createRng(state.seed ^ 0xabcd));
    r.gold = 10 + streak;
    r.phase = "shop";
    r.battle = undefined;
    roll(r, createRng(state.seed), state.turn);
    return r;
  }
  if (state.phase !== "shop") return state;
  const r: Run = { ...state, slots: state.slots.map((f) => f && { ...f }), shop: [...state.shop] };
  const rng = createRng(r.seed);
  switch (a.type) {
    case "plan":
      return { ...r, plan: a.plan };
    case "continue":
      return state;
    case "refresh":
      if (!r.gold) return state;
      r.gold--;
      roll(r, rng);
      return r;
    case "freeze": {
      const o = r.shop[a.i];
      if (!o || o.free) return state;
      r.shop[a.i] = { ...o, frozen: !o.frozen };
      return r;
    }
    case "sell": {
      const f = r.slots[a.i];
      if (!f || f.owned) return state;
      r.gold += level(f);
      r.slots[a.i] = null;
      if (skill(f) === "DOGE-healer") active(r).forEach((x) => x.hp++);
      return r;
    }
    case "swap":
    case "merge":
    case "buy": {
      const target = r.slots[a.to];
      if (target === undefined) return state;
      if (a.type === "swap") {
        const f = r.slots[a.i];
        if (!f || a.i === a.to) return state;
        r.slots[a.to] = f;
        r.slots[a.i] = target;
        return r;
      }
      if (a.type === "merge") {
        const f = r.slots[a.i];
        if (!f || !target || a.i === a.to || !canMerge(f, target)) return state;
        r.slots[a.i] = null;
        merge(r, rng, target);
      } else {
        const o = r.shop[a.i];
        if (!o || (!o.free && r.gold < 3)) return state;
        const f = o.item;
        if ("clan" in f) {
          if (target) {
            if (!canMerge(f, target)) return state;
            merge(r, rng, target);
          } else r.slots[a.to] = { ...f };
          const friends = active(r).filter((x) => x !== r.slots[a.to]);
          if (skill(f) === "DOGE-striker" && friends.length) rng.pick(friends).atk++;
        } else if (!target || !feed(target, f)) return state;
        if (o.free) r.shop.splice(a.i, 1);
        else {
          r.gold -= 3;
          r.shop[a.i] = null;
        }
      }
      r.seed = nextSeed(rng);
      return r;
    }
    case "fight": {
      const team = active(r);
      team.forEach((f, i) => {
        switch (skill(f)) {
          case "BTC-healer":
            team.forEach((x) => x.hp++);
            break;
          case "UNI-tank":
            f.hp++;
            break;
          case "UNI-healer":
            if (i) {
              team[i - 1].atk++;
              team[i - 1].hp++;
            }
            break;
          case "MATIC-healer":
            if (i) team[0].atk += 2;
            break;
        }
      });
      const line = team.map((f) => ({ ...f }));
      const target = r.plan === "guard" ? guardTarget(line) : null;
      if (target) target.shield = true;
      if (r.plan === "rally") line.forEach((f) => f.atk++);
      r.battle = resolveBattle(
        line,
        r.plan === "flank" ? [...r.ghost].reverse() : r.ghost,
        nextSeed(rng),
        target ? line.indexOf(target) : -1,
      );
      // Persist only cosmetic experience. The combat roster is always rebuilt
      // from the same base stats at the start of a run.
      r.xp = { ...state.xp };
      for (const f of r.slots)
        if (f?.owned) {
          const bonus = team[r.battle.mvpIndex] === f ? 10 : 0;
          r.xp[f.tokenId] = (r.xp[f.tokenId] ?? 0) + 20 + bonus;
        }
      team.forEach((f) => (f.boost = 0));
      r.phase = "battle";
      r.seed = nextSeed(rng);
      return r;
    }
  }
}
