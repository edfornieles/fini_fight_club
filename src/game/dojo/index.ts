/**
 * Cozy Dojo engine — zero React deps, deterministic Mulberry32 RNG.
 *
 * Core promise: your 3 official Finis are NEVER sold or churned. Between
 * matches you coach *them* with a snack to carry, move scrolls, and order,
 * then auto-battle async rival ghost trios until three wins or the last heart.
 */
import { cupFor, type Tier } from "./ladder";
import { signature } from "./signatures";
import { bossFor } from "./bosses";
import { giveItem, MOVE_LIST, SNACK_LIST, SNACKS } from "./items";
import { familyMultiplier } from "./matchups";
import { createRng, type RNG } from "../rng";
import { roster, type Fini } from "../run/roster";
import type {
  DojoBattleResult,
  DojoFrame,
  DojoHit,
  DojoOffer,
  DojoRun,
  DojoUnit,
  ItemUse,
  MoveId,
  SnackId,
  SouvenirDef,
} from "./types";

export * from "./types";
export * from "./items";

export const TOTAL_ROUNDS = 3;
export const START_HEARTS = 3;
export const START_COINS = 6;
/** Attack this many times without being knocked out and the next attack is a Mega. */
export const MEGA_AT = 3;
export const MEGA_POWER = 2;

export const SOUVENIRS: SouvenirDef[] = [
  { id: "cup", label: "Acorn Cup", emoji: "🏆" },
  { id: "tv", label: "Cozy TV", emoji: "📺" },
  { id: "cushion", label: "Cloud Cushion", emoji: "🛋️" },
  { id: "mushroom", label: "Forest Lamp", emoji: "🍄" },
  { id: "flower", label: "Flower Pot", emoji: "🌸" },
  { id: "rug", label: "Star Rug", emoji: "⭐" },
];

const RIVAL_NAMES = [
  "Clover Club",
  "Snack Squad",
  "Mochi Crew",
  "Rainy Pals",
  "Starlight Trio",
  "Pebble Pack",
  "Berry Brigade",
  "Biscuit Bunch",
];

const DEFAULT_MOVE_FOR_ROLE: Record<DojoUnit["role"], MoveId> = {
  tank: "shell_up",
  striker: "first_bounce",
  healer: "tea_time",
};

/** A Fini that has Awakened plays one rarity higher: new stats and the special that comes with it. */
export function awaken(u: DojoUnit, f: Fini, steps: number): DojoUnit {
  if (!steps) return u;
  const up = baseUnit({ ...f, tier: Math.min(6, (f.tier ?? 1) + steps) });
  const was = baseUnit(f);
  return { ...u, atk: u.atk + up.atk - was.atk, hp: u.hp + up.hp - was.hp, special: up.special ?? u.special };
}

export function baseUnit(f: Fini, displayName?: string): DojoUnit {
  // Rarity counts in battle, exactly as the card promises (packRarity RARITY_PERKS).
  const tier = f.tier ?? 1;
  const bonusHp = tier >= 5 ? 2 : tier >= 3 ? 1 : 0;
  const bonusAtk = tier >= 6 ? 2 : tier >= 4 ? 1 : 0;
  const baseAtk = { tank: 3, striker: 4, healer: 3 }[f.role] + bonusAtk;
  const baseHp = { tank: 8, striker: 6, healer: 7 }[f.role] + bonusHp;
  return {
    tokenId: f.tokenId,
    name: displayName?.trim() || f.name,
    family: f.family,
    clan: f.clan,
    role: f.role,
    atk: baseAtk,
    hp: baseHp,
    move: DEFAULT_MOVE_FOR_ROLE[f.role],
    moveLv: 1,
    held: null,
    sparks: 0,
    ...(tier >= 6 ? { special: "crown" as const } : tier === 5 ? { special: "rainbow" as const } : tier === 4 ? { special: "bubble" as const } : {}),
  };
}

function nextSeed(rng: RNG): number {
  return rng.int(1, 2147483647);
}

const EARLY_SNACKS: SnackId[] = ["berry", "acorn", "chamomile", "fizzy_pop"];
const PREMIUM_SNACKS: SnackId[] = ["chili", "honey", "lucky_charm"];

function rollShop(rng: RNG, old: (DojoOffer | null)[] = [], round = 1): (DojoOffer | null)[] {
  const pool = round <= 2 ? SNACK_LIST.filter((x) => EARLY_SNACKS.includes(x.id)) : SNACK_LIST;
  const out: (DojoOffer | null)[] = [];
  for (let i = 0; i < 3; i++) {
    const prev = old[i];
    if (prev?.frozen && prev.kind === "snack") out.push(prev);
    else {
      // Never offer the same snack twice at once; the last round guarantees one premium treat in slot 0.
      const taken = [...out, ...old.slice(i + 1).filter((o) => o?.frozen)].map((o) => o?.item.id);
      const source =
        round >= TOTAL_ROUNDS && i === 0
          ? SNACK_LIST.filter((x) => PREMIUM_SNACKS.includes(x.id) && !taken.includes(x.id))
          : pool.filter((x) => !taken.includes(x.id));
      const choices = source.length ? source : pool.filter((x) => !taken.includes(x.id));
      out.push({ kind: "snack", item: rng.pick(choices.length ? choices : SNACK_LIST), frozen: false });
    }
  }
  const prevMove = old[3];
  if (prevMove?.frozen && prevMove.kind === "move") out.push(prevMove);
  else out.push({ kind: "move", item: rng.pick(MOVE_LIST), frozen: false });
  return out;
}

export function generateRival(
  round: number,
  rng: RNG,
  yours: number[] = [],
): { team: DojoUnit[]; label: string } {
  // Never face a copy of one of your own Finis.
  const pool = roster.filter((f) => !yours.includes(f.tokenId));
  const picks: Fini[] = [];
  while (picks.length < 3) {
    const f = rng.pick(pool);
    if (!picks.some((p) => p.tokenId === f.tokenId)) picks.push(f);
  }
  const team = picks.map((f) => baseUnit(f));
  // Ramp across the cup's rounds so coaching & order genuinely decide fights.
  // The last round is as tough as round five of the old five-battle cups.
  // Round 1 is a gentle warm-up (a couple of points weaker), then each round adds strength.
  // -2, +1, +5: a gentle warm-up, a fair middle, then the boss round.
  const bonus = [-2, 1, 5][Math.min(round, TOTAL_ROUNDS) - 1] + rng.int(-1, 1);
  for (let i = 0; i < Math.abs(bonus); i++) {
    const u = rng.pick(team);
    if (bonus < 0) u.hp = Math.max(4, u.hp - 1);
    else if (rng.chance(0.45)) u.atk++;
    else u.hp++;
  }
  if (round >= 2) team[0].move = rng.pick(MOVE_LIST).id;
  if (round >= 3) team[0].held = rng.pick(["acorn", "chamomile", "lucky_charm", "fizzy_pop"] as SnackId[]);
  if (round >= 3) team[1].move = rng.pick(MOVE_LIST).id;
  return { team, label: rng.pick(RIVAL_NAMES) };
}

/** Start a fresh five-win Cozy Dojo tournament with your exact 3 Finis. */
export function newDojoRun(
  seed: number,
  starterIds?: number[] | null,
  namesByToken: Record<string, string> = {},
  tier: Tier = "meadow",
): DojoRun {
  const rng = createRng(seed);
  const chosen = (starterIds ?? [])
    .map((id) => roster.find((f) => f.tokenId === id))
    .filter((f): f is Fini => !!f)
    .slice(0, 3);
  const squad =
    chosen.length === 3
      ? chosen
      : (["tank", "striker", "healer"] as const).map((role) => rng.pick(roster.filter((f) => f.role === role)));
  const rival = generateRival(
    1,
    createRng(seed ^ 0x5f37),
    squad.map((f) => f.tokenId),
  );
  return {
    seed: nextSeed(rng),
    round: 1,
    tier,
    hearts: cupFor(tier).hearts,
    wins: 0,
    coins: START_COINS,
    streak: 0,
    phase: "camp",
    team: squad.map((f) => baseUnit(f, namesByToken[String(f.tokenId)])),
    rival: rival.team,
    rivalLabel: rival.label,
    shop: rollShop(rng),
  };
}

type RuntimeUnit = DojoUnit & {
  maxHp: number;
  shields: ("shell_up" | "acorn" | "bubble")[];
  specialReady: boolean;
  burstNow?: boolean;
  /** Still has something to eat. */
  hungry: boolean;
  charmReady: boolean;
  damageDealt: number;
};

function hydrate(team: DojoUnit[]): RuntimeUnit[] {
  return team.map((u) => ({
    ...u,
    maxHp: u.hp,
    shields: [...(u.held === "acorn" ? ["acorn" as const] : []), ...(u.special === "bubble" ? ["bubble" as const] : [])],
    specialReady: !!u.special && u.special !== "bubble",
    spent: false,
    hungry: !!u.held && !!SNACKS[u.held].eat,
    charmReady: u.held === "lucky_charm",
    damageDealt: 0,
    sparks: u.held === "fizzy_pop" ? MEGA_AT - 1 : 0,
  }));
}

function snap(u: RuntimeUnit): DojoUnit {
  return {
    tokenId: u.tokenId,
    name: u.name,
    family: u.family,
    clan: u.clan,
    role: u.role,
    atk: u.atk,
    hp: Math.max(0, u.hp),
    maxHp: u.maxHp,
    move: u.move,
    moveLv: u.moveLv ?? 1,
    held: u.held,
    sparks: u.sparks,
    spent: u.spent,
  };
}

export function resolveDojoBattle(youTeam: DojoUnit[], themTeam: DojoUnit[], seed: number): DojoBattleResult {
  // A little luck: a few hits land 1 harder or 1 softer. Seeded, so a replay plays out the same,
  // but the same two teams don't always end the same way, and good prep shifts the odds.
  // Each roll depends only on the seed, the attacker and how many times it has swung, so the
  // same match reads the same from either side, and a mirror match stays a draw.
  const swings = new Map<number, number>();
  // Seed 0 means no luck at all: the exact rules, for tests and puzzles that must be exact.
  const luckFor = (id: number) => {
    if (seed === 0) return 50;
    const n = (swings.get(id) ?? 0) + 1;
    swings.set(id, n);
    let h = Math.imul(seed ^ Math.imul(id, 2654435761) ^ Math.imul(n, 40503), 2246822519) >>> 0;
    h ^= h >>> 15; h = Math.imul(h, 3266489917) >>> 0; h ^= h >>> 13;
    return (h % 100) + 1;
  };
  const you = hydrate(youTeam);
  const them = hydrate(themTeam);
  const frames: DojoFrame[] = [];
  let hits: DojoHit[] = [];
  let notes: string[] = [];
  let uses: ItemUse[] = [];
  const sideOf = (u: RuntimeUnit) => (you.includes(u) ? ("you" as const) : ("them" as const));

  /** Records an item or move doing its job, on the hit that has just been added. */
  const used = (u: RuntimeUnit, item: ItemUse["item"], text: string, worked = true) => {
    uses.push({
      tokenId: u.tokenId,
      side: sideOf(u),
      name: u.name,
      item,
      text,
      worked,
      hit: hits.length ? hits.length - 1 : undefined,
    });
    if (item === u.held) u.spent = true;
  };

  let talents: NonNullable<DojoFrame["talents"]> = [];
  const pushFrame = (entrants?: DojoFrame["entrants"]) => {
    frames.push({ you: you.map(snap), them: them.map(snap), hits, notes, uses, entrants, talents });
    talents = [];
    hits = [];
    notes = [];
    uses = [];
  };

  /** Eats the carried snack if this is its moment. */
  const eat = (u: RuntimeUnit, when: "enter" | "hurt" | "low") => {
    const snack = u.held && u.hungry && u.hp > 0 ? SNACKS[u.held] : null;
    if (snack?.eat?.when !== when) return false;
    u.hungry = false;
    const hp = Math.min(snack.eat.hp ?? 0, u.maxHp - u.hp);
    const atk = snack.eat.atk ?? 0;
    u.hp += hp;
    u.atk += atk;
    const gain = [hp && `+${hp} ♥`, atk && `+${atk} ⚔`].filter(Boolean).join(" ");
    notes.push(`${snack.icon} ${u.name} had ${snack.name} (${gain})`);
    used(u, snack.id, `Yum! ${gain}`);
    return true;
  };

  const applyDamage = (
    attacker: RuntimeUnit,
    target: RuntimeUnit,
    raw: number,
    mult = 1,
    label = "",
    mega = false,
  ) => {
    if (target.hp <= 0) return 0;
    const power = Math.max(1, Math.round(raw * mult));
    const shield = target.shields.shift();
    if (shield) {
      hits.push({
        attackerId: attacker.tokenId,
        targetId: target.tokenId,
        attacker: attacker.name,
        target: target.name,
        targetSide: sideOf(target),
        damage: 0,
        multiplier: mult,
        mega,
        note: `${target.name}'s ${shield === "acorn" ? "Acorn" : shield === "bubble" ? "🫧 Bubble Guard" : "Shell Up"} blocked ${mega ? "the Mega" : "it"}!`,
      });
      if (shield === "bubble") notes.push(`🫧 ${target.name}'s Bubble Guard blocked ${power} damage`);
      else used(target, shield, `Blocked ${power} damage${mega ? " from a Mega" : ""}`);
      return 0;
    }
    let dmg = power;
    let charmed = false;
    if (target.hp - dmg <= 0 && target.charmReady) {
      target.charmReady = false;
      dmg = target.hp - 1;
      charmed = true;
    }
    const dealt = Math.min(target.hp, dmg);
    target.hp -= dealt;
    attacker.damageDealt += dealt;
    hits.push({
      attackerId: attacker.tokenId,
      targetId: target.tokenId,
      attacker: attacker.name,
      target: target.name,
      targetSide: sideOf(target),
      // The full strength of the blow, even when less health than that was left.
      damage: dmg,
      multiplier: mult,
      mega,
      note: charmed
        ? `${target.name}'s Lucky Charm held on at 1 ♥!`
        : label ||
          `${mega ? "Mega hit! " : ""}${attacker.name} hit ${target.name} for ${dmg}${mult > 1 ? ". Super strong!" : mult < 1 ? ". Not very strong…" : ""}`,
    });
    if (charmed) used(target, "lucky_charm", "Saved from a knockout");
    if (dealt > 0) eat(target, "hurt");
    if (target.hp <= target.maxHp / 2) eat(target, "low");
    return dealt;
  };

  /** A normal attack, or a Mega if this Fini has lasted long enough. */
  const strike = (u: RuntimeUnit, foe: RuntimeUnit, mult: number) => {
    const mega = u.sparks >= MEGA_AT;
    u.sparks = mega ? 0 : u.sparks + 1;
    const index = hits.length;
    const burst = u.burstNow ? 2 : 1;
    u.burstNow = false;
    const roll = luckFor(u.tokenId);
    const swing = roll <= 15 ? 1 : roll > 88 ? -1 : 0;
    const dealt = applyDamage(u, foe, Math.max(1, u.atk * (mega ? MEGA_POWER : 1) * burst + swing), mult, "", mega);
    if (hits[index]) hits[index].sparksAfter = u.sparks;
    if (mega && u.held === "fizzy_pop" && !u.spent)
      used(
        u,
        "fizzy_pop",
        dealt ? `Early Mega hit for ${hits[hits.length - 1].damage}` : "Early Mega, but it was blocked",
        dealt > 0,
      );
    return dealt;
  };

  pushFrame();

  const handleFaint = (u: RuntimeUnit) => {
    if (u.hp > 0 || u.move !== "tag_back") return;
    const lv = u.moveLv ?? 1;
    const boost = lv === 3 ? 5 : lv === 2 ? 3 : 2;
    const next = (sideOf(u) === "you" ? you : them).find((x) => x.hp > 0);
    if (next) {
      next.atk += boost;
      notes.push(`🔁 ${u.name}'s Tag Back gave ${next.name} +${boost} ⚔`);
      used(u, "tag_back", `Gave ${next.name} +${boost} ⚔`);
    }
  };

  // It is always one against one, so a Fini uses its opening move as it steps in.
  const entered = new Set<RuntimeUnit>();
  const stepIn = (u: RuntimeUnit, foe: RuntimeUnit) => {
    const lv = u.moveLv ?? 1;
    if (u.move === "shell_up") {
      u.shields.unshift("shell_up");
      if (lv >= 3) u.shields.unshift("shell_up");
      if (lv === 2) {
        u.hp += 2;
        u.maxHp += 2;
      }
      notes.push(`🛡️ ${u.name} used Shell Up${lv > 1 ? ` ★${lv}` : ""}`);
    } else if (u.move === "cheer") {
      const boost = lv;
      for (const a of sideOf(u) === "you" ? you : them) a.atk += boost;
      notes.push(`📣 ${u.name} cheered the team (+${boost} ⚔ each)`);
      used(u, "cheer", `Whole team got +${boost} ⚔`);
    } else if (u.move === "tea_time") {
      const heal = lv === 3 ? 7 : lv === 2 ? 5 : 3;
      u.hp += heal;
      u.maxHp += heal;
      notes.push(`🍵 ${u.name} sipped Tea Time (+${heal} ♥)`);
      used(u, "tea_time", `Gained ${heal} ♥`);
    } else if (u.move === "first_bounce") {
      const dmg = lv * 2;
      const bump = applyDamage(u, foe, dmg, 1, `⚡ ${u.name}'s First Bounce hit ${foe.name}`);
      used(u, "first_bounce", bump ? `Bumped ${foe.name} for ${bump}` : `${foe.name} blocked it`, bump > 0);
    } else return false;
    return true;
  };

  for (let turn = 0; turn < 60; turn++) {
    const a = you.find((u) => u.hp > 0);
    const b = them.find((u) => u.hp > 0);
    if (!a || !b) break;

    const arriving = [a, b].filter((u) => !entered.has(u));
    if (arriving.length) {
      // Resolve both teams' conditions against the same pre-entry stats.
      const triggered = arriving.filter((u) => {
        const line = you.includes(u) ? you : them;
        return line.length === 3 && signature(u).ready(u, u === a ? b : a, line.indexOf(u));
      });
      for (const u of triggered) {
        const line = you.includes(u) ? you : them;
        const next = line[line.indexOf(u) + 1];
        const target = u.role === "healer" && next ? next : u;
        const hp = u.role === "tank" ? 2 : u.role === "healer" ? (next ? 3 : 1) : 0;
        target.hp += hp;
        target.maxHp += hp;
        if (!hp) target.atk++;
        const text =
          u.name + " · " + signature(u).name + " → " + target.name + (hp ? " +" + hp + " ♥" : " +1 ⚔");
        talents.push({ side: sideOf(u), source: u.tokenId, target: target.tokenId, text });
        notes.push(text);
      }
      if (talents.length) pushFrame();
      // Defences must be in place before either side fires First Bounce.
      const entrants = arriving
        .sort((x, y) => Number(x.move === "first_bounce") - Number(y.move === "first_bounce"))
        .filter((u) => {
          entered.add(u);
          const ate = eat(u, "enter");
          return stepIn(u, u === a ? b : a) || ate;
        })
        .map((u) => ({ tokenId: u.tokenId, side: sideOf(u), name: u.name }));
      if (entrants.length) {
        handleFaint(a);
        handleFaint(b);
        pushFrame(entrants);
        continue;
      }
    }

    const mA = familyMultiplier(a.family, b.family);
    const mB = familyMultiplier(b.family, a.family);
    // Rarity specials fire as both Finis square up, before either swings, so neither side goes first.
    for (const u of [a, b]) {
      if (!u.specialReady) continue;
      u.specialReady = false;
      if (u.special === "rainbow") {
        u.burstNow = true;
        notes.push(`🌈 ${u.name}'s Rainbow Burst! Double strength`);
      } else if (u.special === "crown") {
        for (const f of sideOf(u) === "you" ? you : them) if (f.hp > 0) f.hp = Math.min(f.maxHp, f.hp + 2);
        notes.push(`👑 ${u.name}'s Crown Cheer healed the team +2 ♥`);
      }
    }
    const dealtA = strike(a, b, mA);
    const dealtB = strike(b, a, mB);

    // Lock both counters before either deals damage.
    if (a.hp > 0 && b.hp > 0) {
      for (const [u, foe, hurt] of [
        [a, b, dealtB],
        [b, a, dealtA],
      ] as const) {
        if (!hurt || u.move !== "counter_pop") continue;
        const pop = u.moveLv ?? 1;
        const damage = applyDamage(u, foe, pop, 1, `${u.name} popped back for ${pop}`);
        used(u, "counter_pop", damage ? "Popped back for " + damage : "Counter blocked", damage > 0);
      }
    }
    handleFaint(a);
    handleFaint(b);
    pushFrame();
  }

  const youAlive = you.some((u) => u.hp > 0);
  const themAlive = them.some((u) => u.hp > 0);
  const outcome: DojoBattleResult["outcome"] =
    youAlive && !themAlive ? "you" : themAlive && !youAlive ? "them" : "draw";

  const mvp = you.reduce((best, u) => (u.damageDealt > best.damageDealt ? u : best), you[0]);
  const mvpIndex = Math.max(0, you.indexOf(mvp));
  const summary =
    outcome === "you"
      ? `Victory! ${mvp.name} led the way (${mvp.damageDealt} dmg).`
      : outcome === "them"
        ? `Close match! Adjust your order, snacks, or moves and try again.`
        : `Dead heat! No hearts lost.`;

  // Deterministic Coach's Grade rewards smart resource use & matchups.
  const allUses = frames.flatMap((f) => f.uses ?? []).filter((x) => x.side === "you" && x.worked);
  const allHits = frames.flatMap((f) => f.hits);
  const superHit = allHits.some((h) => h.targetSide === "them" && h.multiplier > 1);
  const megaBlocked = allHits.some((h) => h.targetSide === "you" && h.mega && h.damage === 0);
  const savedItem = outcome === "you" && you.some((u) => !!u.held && !u.spent);
  let score = outcome === "you" ? 2 : outcome === "draw" ? 1 : 0;
  const gNotes: string[] = [];
  if (superHit) {
    score += 1;
    gNotes.push("Super-effective matchup");
  }
  if (megaBlocked) {
    score += 1;
    gNotes.push("Blocked a Mega");
  }
  if (allUses.length >= 2) {
    score += 1;
    gNotes.push(`${allUses.length} clutch triggers`);
  }
  if (savedItem) {
    score += 1;
    gNotes.push("Saved a held item!");
  }
  const letter = score >= 4 ? "S" : score === 3 ? "A" : score === 2 ? "B" : "C";

  return { frames, outcome, mvpIndex, mvpName: mvp.name, summary, grade: { letter, notes: gNotes } };
}

export type DojoAction =
  | { type: "buy"; offerIndex: number; targetIndex: number }
  | { type: "freeze"; offerIndex: number }
  | { type: "refresh" }
  | { type: "swap"; from: number; to: number }
  | { type: "fight" }
  | { type: "continue" };

export function stepDojo(state: DojoRun, action: DojoAction): DojoRun {
  if (state.phase === "battle" && action.type === "continue" && state.battle) {
    const win = state.battle.outcome === "you";
    const loss = state.battle.outcome === "them";
    const ghostRounds = [
      ...(state.ghostRounds ?? []),
      { stage: state.wins + 1, attempt: state.round, team: state.team },
    ];
    const wins = state.wins + (win ? 1 : 0);
    const hearts = Math.max(0, state.hearts - (loss ? 1 : 0));
    const streak = loss ? Math.min(2, state.streak + 1) : 0;
    const rng = createRng(state.seed);

    if (wins >= TOTAL_ROUNDS) {
      return {
        ...state,
        wins,
        hearts,
        streak,
        phase: "won",
        ghostRounds,
        rewardSouvenir: rng.pick(SOUVENIRS),
      };
    }
    if (hearts <= 0) {
      return { ...state, ghostRounds, wins, hearts, streak, phase: "lost" };
    }
    const round = state.round + 1;
    const endFrame = state.battle.frames[state.battle.frames.length - 1];
    // A snack is gone only if it was actually used.
    const team = state.team.map((u, i) => {
      const fin = endFrame?.you[i];
      return fin?.spent ? { ...u, held: null, spent: false } : { ...u, spent: false };
    });
    const generated = generateRival(
      wins + 1,
      createRng(state.seed ^ 0x5f37),
      team.map((u) => u.tokenId),
    );
    // The last win of a cup is against the island's boss, who leads two of the round's rivals.
    const boss = wins + 1 >= TOTAL_ROUNDS ? bossFor(state.tier) : null;
    const rival = boss
      ? { team: [{ ...boss.unit }, ...generated.team.slice(1)], label: boss.title }
      : generated;
    return {
      ...state,
      round,
      ghostRounds,
      matched: boss ? "boss" : undefined,
      wins,
      hearts,
      streak,
      team,
      coins: state.coins + START_COINS + streak,
      income: { saved: state.coins, comeback: streak },
      phase: "camp",
      rival: rival.team,
      rivalLabel: rival.label,
      shop: rollShop(rng, state.shop, round),
      seed: nextSeed(rng),
      battle: undefined,
    };
  }

  if (state.phase !== "camp") return state;
  const rng = createRng(state.seed);

  switch (action.type) {
    case "swap": {
      if (action.from === action.to) return state;
      const team = [...state.team];
      if (!team[action.from] || !team[action.to]) return state;
      [team[action.from], team[action.to]] = [team[action.to], team[action.from]];
      return { ...state, team };
    }
    case "freeze": {
      const offer = state.shop[action.offerIndex];
      if (!offer) return state;
      const shop = [...state.shop];
      shop[action.offerIndex] = { ...offer, frozen: !offer.frozen };
      return { ...state, shop };
    }
    case "refresh": {
      if (state.coins < 1) return state;
      return {
        ...state,
        coins: state.coins - 1,
        shop: rollShop(rng, state.shop, state.round),
        seed: nextSeed(rng),
      };
    }
    case "buy": {
      const offer = state.shop[action.offerIndex];
      const unit = state.team[action.targetIndex];
      const given = offer && unit && state.coins >= offer.item.cost ? giveItem(unit, offer) : null;
      if (!given) return state;
      const team = state.team.map((u, i) => (i === action.targetIndex ? given.unit : u));
      const shop = [...state.shop];
      shop[action.offerIndex] = null;
      return { ...state, team, shop, coins: state.coins - offer!.item.cost + given.refund };
    }
    case "fight": {
      const battle = resolveDojoBattle(state.team, state.rival, nextSeed(rng));
      return { ...state, phase: "battle", battle, seed: nextSeed(rng) };
    }
    default:
      return state;
  }
}
