/**
 * Cozy Dojo engine — zero React deps, deterministic Mulberry32 RNG.
 *
 * Core promise: your 3 official Finis are NEVER sold or churned. Between
 * matches you coach *them* with a snack from your bag and the right order,
 * then auto-battle async rival ghost trios until three wins or the last heart.
 */
import { cupFor, type Tier } from "./ladder";
import { between } from "./teamups";
import { BOSSES, bossFor, CHARGE, REGROW } from "./bosses";
import { offerFor, takeSurprise } from "./surprises";
import { giveSnack, MOVE_LIST, SNACKS } from "./items";
import { familyMultiplier } from "./matchups";
import { createRng, type RNG } from "../rng";
import { firstThirty, likeIt, roster, type Fini } from "../run/roster";
import type {
  DojoBattleResult,
  DojoFrame,
  DojoHit,
  DojoRun,
  DojoUnit,
  ItemUse,
  MoveId,
  SnackId,
  BigMove,
  SouvenirDef,
} from "./types";

export * from "./types";
export * from "./items";
export { needsOne, PICNIC_HP, STAR_ATK, yours } from "./surprises";

export const TOTAL_ROUNDS = 3;
export const START_HEARTS = 3;
/** The Mega bar runs from 0 to this. Full means the next attack is a Mega. */
export const MEGA_FULL = 100;
/** What each attack adds to it. */
export const MEGA_FILL = 50;
/** What one bad blow knocks off it: any that takes this share of the health they step in with. */
export const MEGA_SLIP = 25;
export const BAD_HURT = 0.4;
/** Hurt enough for their Mega bar to waver, unless something keeps it steady. */
export const isShaky = (u: DojoUnit) => u.hp > 0 && u.hp <= (u.maxHp ?? u.hp) * 0.4 && u.held !== "chamomile";
const bar = (n: number) => Math.min(MEGA_FULL, Math.max(0, n));
export const MEGA_POWER = 2;
/** What striking with everything adds, in whole attacks. */
export const BIG_POWER = 1;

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

/** New specials with a power of their own, in place of the one their rarity brings. */
const OWN_POWER: Record<number, "share" | "take" | "give"> = { 11818: "share", 11820: "take", 11821: "give" };
const ALIBOO = 11820;
/** How much strength Light Paws takes, and how much Best Chip gives. */
const TAKES = 1, GIVES = 2;
/** How much richer in health the other one must be before Fair Shares is worth using up. */
const SHARE_GAP = 2;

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
    atk: baseAtk + (f.tokenId === ALIBOO ? 1 : 0), // ed, 29 December 2026: a little stronger
    hp: baseHp,
    move: DEFAULT_MOVE_FOR_ROLE[f.role],
    moveLv: 1,
    held: null,
    sparks: 0,
    ...(OWN_POWER[f.tokenId] ? { special: OWN_POWER[f.tokenId] } : tier >= 6 ? { special: "crown" as const } : tier === 5 ? { special: "rainbow" as const } : tier === 4 ? { special: "bubble" as const } : {}),
  };
}

function nextSeed(rng: RNG): number {
  return rng.int(1, 2147483647);
}

export function generateRival(
  round: number,
  rng: RNG,
  yours: number[] = [],
  tier: Tier = "meadow",
): { team: DojoUnit[]; label: string } {
  // `yours` keeps out copies of your own Finis, and anyone already met in this cup.
  // How strong the team is comes from the first thirty. Who turns up can be anyone just as strong.
  const pool = firstThirty.filter((f) => !yours.includes(f.tokenId));
  const picks: Fini[] = [];
  while (picks.length < 3) {
    const f = rng.pick(pool);
    if (!picks.some((p) => p.tokenId === f.tokenId)) picks.push(f);
  }
  // A boss keeps for the last battle of its cup.
  const bosses = Object.values(BOSSES).map((b) => b.unit.tokenId);
  const free = (f: Fini, i: number) => !bosses.includes(f.tokenId) && !yours.includes(f.tokenId) && !picks.some((p, k) => k !== i && p.tokenId === f.tokenId);
  for (let i = 0; i < 3; i++) picks[i] = rng.pick(likeIt(picks[i]).filter((f) => free(f, i)));
  const team = picks.map((f) => baseUnit(f));
  // Ramp across the cup's battles so snacks & order genuinely decide fights.
  // A gentle warm-up, a fair middle, then the boss's two friends. Set by simulated cups.
  // The first cup is for beginners: free snacks and the hints win it about three times in four.
  const ramp = { meadow: [-4, 0, 1], sunset: [-2, 2, 5], moonlit: [-2, 2, 6] }[tier];
  // First packs hold more commons since Gen 1, so new teams are weaker. The first cup makes up for it: simulated cups
  // go as they did with the first thirty (scripts/simulateCups.ts).
  const rarity = yours.slice(0, 3).reduce((n, id) => n + (roster.find((f) => f.tokenId === id)?.tier ?? 3), 0);
  const kinder = tier === "meadow" && yours.length >= 3 ? (rarity < 6 ? 5 : rarity < 9 ? 4 : rarity < 12 ? 2 : 0) : 0;
  const bonus = ramp[Math.min(round, TOTAL_ROUNDS) - 1] + rng.int(-1, 1) - kinder;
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

/** Start a fresh three-battle cup with your exact 3 Finis. */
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
      : (["tank", "striker", "healer"] as const).map((role) => rng.pick(firstThirty.filter((f) => f.role === role)));
  const rival = generateRival(
    1,
    createRng(seed ^ 0x5f37),
    squad.map((f) => f.tokenId),
    tier,
  );
  return {
    seed: nextSeed(rng),
    round: 1,
    tier,
    hearts: cupFor(tier).hearts,
    wins: 0,
    bag: [],
    phase: "camp",
    team: squad.map((f) => baseUnit(f, namesByToken[String(f.tokenId)])),
    rival: rival.team,
    rivalLabel: rival.label,
  };
}

type RuntimeUnit = DojoUnit & {
  maxHp: number;
  shields: ("shell_up" | "acorn" | "bubble" | "ring")[];
  specialReady: boolean;
  burstNow?: boolean;
  /** Still has something to eat. */
  hungry: boolean;
  charmReady: boolean;
  /** Bad blows leave the Mega bar alone. */
  steady: boolean;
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
    steady: u.held === "chamomile",
    damageDealt: 0,
    sparks: u.charged || u.rule === "wave" ? MEGA_FULL : 0,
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

/** `big` is your one big move. Everything up to the moment it was made plays out exactly as it did without it. */
export function resolveDojoBattle(youTeam: DojoUnit[], themTeam: DojoUnit[], seed: number, big?: BigMove): DojoBattleResult {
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

  const pushFrame = (entrants?: DojoFrame["entrants"], teamUp?: DojoFrame["teamUp"], own?: DojoFrame["own"]) => {
    frames.push({ you: you.map(snap), them: them.map(snap), hits, notes, uses, entrants, ...(teamUp && { teamUp }), ...(own && { own }) });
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
    if (snack.eat.mega) u.sparks = MEGA_FULL;
    const gain = [snack.eat.mega && "Full Mega", hp && `+${hp} ♥`, atk && `+${atk} ⚔`].filter(Boolean).join(" ");
    notes.push(`${u.name} had ${snack.name} (${gain})`);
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
    blocked = false,
  ) => {
    if (target.hp <= 0) return 0;
    const power = Math.max(1, Math.round(raw * mult));
    if (blocked) {
      hits.push({
        attackerId: attacker.tokenId,
        targetId: target.tokenId,
        attacker: attacker.name,
        target: target.name,
        targetSide: sideOf(target),
        damage: 0,
        multiplier: mult,
        mega,
        big: "block",
        note: `${target.name} blocked a ${mega ? "Mega" : "blow"} worth ${power}!`,
      });
      return 0;
    }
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
        note: `${target.name}'s ${shield === "acorn" ? "Acorn" : shield === "bubble" ? "🫧 Bubble Guard" : shield === "ring" ? "Fairy Ring" : "Shell Up"} blocked ${mega ? "the Mega" : "it"}!`,
      });
      if (shield === "bubble") notes.push(`🫧 ${target.name}'s Bubble Guard blocked ${power} damage`);
      else if (shield === "ring") notes.push(`${target.name}'s Fairy Ring blocked ${power} damage`);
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
    if (target.hp <= 0 && attacker.rule === "charge" && attacker.hp > 0) {
      attacker.atk += CHARGE;
      notes.push(`${attacker.name} grew stronger (+${CHARGE} ⚔)`);
      used(attacker, "rule", `Knockout! +${CHARGE} ⚔`);
    }
    return dealt;
  };

  /** A normal attack, or a Mega if this Fini has lasted long enough. */
  const strike = (u: RuntimeUnit, foe: RuntimeUnit, mult: number, mega: boolean, move?: BigMove["kind"]) => {
    const burst = u.burstNow ? 2 : 1;
    u.burstNow = false;
    const roll = luckFor(u.tokenId);
    const swing = roll <= 15 ? 1 : roll > 88 ? -1 : 0;
    return applyDamage(u, foe, Math.max(1, u.atk * ((mega ? MEGA_POWER : 1) + (move === "strike" ? BIG_POWER : 0)) * burst + swing), mult, "", mega, move === "block");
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

  let moved = false;
  for (let turn = 0; turn < 60; turn++) {
    const a = you.find((u) => u.hp > 0);
    const b = them.find((u) => u.hp > 0);
    if (!a || !b) break;

    const arriving = [a, b].filter((u) => !entered.has(u));
    if (arriving.length) {
      // Whoever steps in may team up with the one behind them. Help comes before harm, so it is the same from either side.
      const together = arriving
        .flatMap((u) => {
          const line = you.includes(u) ? you : them, back = line[line.indexOf(u) + 1], t = between(u, back);
          return t ? [{ u, back, t, line, foes: line === you ? them : you, foe: u === a ? b : a }] : [];
        })
        .sort((x, y) => Number(!!x.t.hurt) - Number(!!y.t.hurt));
      for (const { u, back, t, line, foes, foe } of together) {
        const grow = (x: RuntimeUnit, { hp = 0, atk = 0 }: { hp?: number; atk?: number }) => { x.hp += hp; x.maxHp += hp; x.atk += atk; };
        const hurt = (x: RuntimeUnit, n: number) => { if (x.hp > 0) x.hp = Math.max(1, x.hp - n); };
        if (t.front) {
          grow(u, t.front);
          u.sparks = bar(u.sparks + (t.front.mega ?? 0));
          if (t.front.shield) u.shields.push("ring");
        }
        if (t.all) for (const x of line) if (x.hp > 0) grow(x, t.all);
        if (t.hurt?.front) hurt(foe, t.hurt.front);
        if (t.hurt?.all) for (const x of foes) hurt(x, t.hurt.all);
        notes.push(`${t.story}.`);
        pushFrame(undefined, { side: sideOf(u), id: t.id, front: u.tokenId, back: back.tokenId });
      }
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

    // Fair Shares waits for someone with more health, then has a beat to itself.
    const sharer = [[a, b], [b, a]].find(([u, foe]) => u.special === "share" && u.specialReady && foe.hp >= u.hp + SHARE_GAP);
    if (sharer) {
      const [u, foe] = sharer, all = u.hp + foe.hp;
      u.specialReady = false;
      u.hp = Math.ceil(all / 2);
      foe.hp = all - u.hp;
      u.maxHp = Math.max(u.maxHp, u.hp);
      notes.push(`${u.name} used Fair Shares: ${u.hp} ♥ each`);
      pushFrame(undefined, undefined, { side: sideOf(u), tokenId: u.tokenId, name: "Fair Shares", does: `${u.hp} ♥ each`, power: "share" });
      continue;
    }
    // Light Paws and Best Chip come out as they square up, and have a beat to themselves too.
    const own = [[a, b], [b, a]].find(([u, foe]) => u.specialReady && (u.special === "give" || (u.special === "take" && foe.atk > TAKES)));
    if (own) {
      const [u, foe] = own, side = sideOf(u);
      u.specialReady = false;
      if (u.special === "take") {
        foe.atk -= TAKES;
        u.atk += TAKES;
        notes.push(`${u.name} used Light Paws: took ${TAKES} ⚔`);
        pushFrame(undefined, undefined, { side, tokenId: u.tokenId, name: "Light Paws", does: `Took ${TAKES} ⚔`, power: "take" });
      } else {
        // The next one in line gets it. If there's nobody left, he keeps it.
        const pal = (side === "you" ? you : them).find((x) => x !== u && x.hp > 0) ?? u;
        pal.atk += GIVES;
        notes.push(`${u.name} used Best Chip: ${pal.name} gets +${GIVES} ⚔`);
        pushFrame(undefined, undefined, { side, tokenId: u.tokenId, name: "Best Chip", does: `${pal.name} gets +${GIVES} ⚔`, power: "give" });
      }
      continue;
    }

    const mA = familyMultiplier(a.family, b.family);
    const mB = familyMultiplier(b.family, a.family);
    // Rarity specials fire as both Finis square up, before either swings, so neither side goes first.
    for (const u of [a, b]) {
      if (!u.specialReady || u.special === "share" || u.special === "take" || u.special === "give") continue;
      u.specialReady = false;
      if (u.special === "rainbow") {
        u.burstNow = true;
        notes.push(`🌈 ${u.name}'s Rainbow Burst! Double strength`);
      } else if (u.special === "crown") {
        for (const f of sideOf(u) === "you" ? you : them) if (f.hp > 0) f.hp = Math.min(f.maxHp, f.hp + 2);
        notes.push(`👑 ${u.name}'s Crown Cheer healed the team +2 ♥`);
      }
    }
    // Both blows land at the same moment, so whether each is a Mega is settled before either.
    const from = [a, b].map((u) => (u.sparks >= MEGA_FULL ? 0 : u.sparks + (u.fill ?? MEGA_FILL)));
    const first = hits.length;
    const move: BigMove["kind"] | undefined = big && !moved && frames.length > big.after ? big.kind : undefined;
    moved ||= !!move;
    const dealtA = strike(a, b, mA, a.sparks >= MEGA_FULL, move === "strike" ? move : undefined);
    if (move === "strike") hits[first].big = move;
    const second = hits.length;
    const dealtB = strike(b, a, mB, b.sparks >= MEGA_FULL, move === "block" ? move : undefined);
    const slip = (u: RuntimeUnit, dealt: number) => (!u.steady && dealt >= u.maxHp * BAD_HURT ? MEGA_SLIP : 0);
    const slipA = slip(a, dealtB), slipB = slip(b, dealtA);
    // For the screen: the first blow fills one bar and may knock the other, then the second does.
    Object.assign(hits[first], { sparksAfter: bar(from[0]), targetSparks: bar(b.sparks - slipB), slipped: slipB > 0 && b.sparks > 0 });
    a.sparks = bar(from[0] - slipA);
    Object.assign(hits[second], { targetSparks: a.sparks, slipped: slipA > 0 && from[0] > 0 });
    b.sparks = bar(from[1] - slipB);
    hits[second].sparksAfter = b.sparks;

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
    for (const u of [a, b]) {
      if (u.rule !== "regrow" || u.hp <= 0 || u.hp >= u.maxHp) continue;
      const hp = Math.min(REGROW, u.maxHp - u.hp);
      u.hp += hp;
      notes.push(`${u.name} sipped his tea (+${hp} ♥)`);
      used(u, "rule", `Sipped his tea: +${hp} ♥`);
    }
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
        ? `Close match! Try another order or other snacks.`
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

/** The list with one moved to a new place. */
export function slide<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** The luck of a battle that began from this seed. */
const battleSeed = (before: number) => nextSeed(createRng(before));

export type DojoAction =
  | { type: "pack"; bag: SnackId[] }
  | { type: "give"; snack: SnackId; targetIndex: number }
  | { type: "swap"; from: number; to: number }
  /** Slides one to a new place in line; the others shuffle along. */
  | { type: "move"; from: number; to: number }
  /** One of the three surprises, and which of yours it is for if it needs one. */
  | { type: "take"; index: number; target?: number }
  | { type: "fight" }
  /** Your one big move, made while the battle is on. */
  | { type: "big"; move: BigMove }
  | { type: "continue" };

export function stepDojo(state: DojoRun, action: DojoAction): DojoRun {
  if (state.phase === "battle" && action.type === "continue" && state.battle) {
    const win = state.battle.outcome === "you";
    const loss = state.battle.outcome === "them";
    const ghostRounds = [
      ...(state.ghostRounds ?? []),
      { stage: Math.min(state.round, TOTAL_ROUNDS), attempt: state.round, team: state.team },
    ];
    const wins = state.wins + (win ? 1 : 0);
    const hearts = Math.max(0, state.hearts - (loss ? 1 : 0));
    const rng = createRng(state.seed);
    // The last battle decides the trophy, whatever came before. A draw there is enough.
    const last = state.round >= TOTAL_ROUNDS;

    if (last && !loss) {
      return {
        ...state,
        wins,
        hearts,
        phase: "won",
        ghostRounds,
        rewardSouvenir: rng.pick(SOUVENIRS.filter((x) => x.id !== "cup")),
      };
    }
    if (last || hearts <= 0) {
      return { ...state, ghostRounds, wins, hearts, phase: "lost" };
    }
    const round = state.round + 1;
    const endFrame = state.battle.frames[state.battle.frames.length - 1];
    // A snack is gone only if it was actually used.
    const team = state.team.map((u, i) => {
      const fin = endFrame?.you[i];
      const after = { ...u, spent: false };
      delete after.charged;
      return fin?.spent ? { ...after, held: null, treated: false } : after;
    });
    // Nobody you have already fought comes back in the same cup.
    const met = [...(state.met ?? []), ...state.rival.map((u) => u.tokenId)];
    const generated = generateRival(
      round,
      createRng(state.seed ^ 0x5f37),
      [...team.map((u) => u.tokenId), ...(state.resting ? [state.resting.tokenId] : []), ...met],
      state.tier,
    );
    const offer = offerFor(state, team);
    // The last battle of a cup is against the island's boss, who leads two more rivals.
    const boss = round >= TOTAL_ROUNDS ? bossFor(state.tier) : null;
    const rival = boss
      ? { team: [{ ...boss.unit }, ...generated.team.slice(1)], label: boss.title }
      : generated;
    return {
      ...state,
      round,
      ghostRounds,
      matched: boss ? "boss" : undefined,
      met,
      wins,
      hearts,
      team,
      phase: "camp",
      rival: rival.team,
      rivalLabel: rival.label,
      seed: nextSeed(rng),
      battle: undefined,
      offer,
      seen: [...(state.seen ?? []), ...offer.map((s) => s.kind)],
    };
  }

  if (state.phase === "battle" && action.type === "big") {
    if (state.big || state.before === undefined) return state;
    const battle = resolveDojoBattle(state.team, state.rival, battleSeed(state.before), action.move);
    // What has been seen stays the very same, so the screen carries on without a hitch.
    const seen = state.battle!.frames.slice(0, action.move.after + 1);
    return { ...state, big: action.move, battle: { ...battle, frames: [...seen, ...battle.frames.slice(seen.length)] } };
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
    case "move": {
      if (action.from === action.to || !state.team[action.from] || !state.team[action.to]) return state;
      return { ...state, team: slide(state.team, action.from, action.to) };
    }
    case "pack": {
      if (!state.packing) return state;
      return { ...state, packing: undefined, bag: action.bag.slice(0, state.packing) };
    }
    case "give": {
      const at = state.bag.indexOf(action.snack);
      const unit = state.team[action.targetIndex];
      const given = at >= 0 && unit ? giveSnack(unit, action.snack) : null;
      if (!given) return state;
      const team = state.team.map((u, i) => (i === action.targetIndex ? given.unit : u));
      const bag = state.bag.filter((_, i) => i !== at);
      if (given.back) bag.push(given.back);
      return { ...state, team, bag };
    }
    case "take":
      return takeSurprise(state, action.index, action.target) ?? state;
    case "fight": {
      const battle = resolveDojoBattle(state.team, state.rival, nextSeed(rng));
      return { ...state, before: state.seed, big: undefined, offer: undefined, phase: "battle", battle, seed: nextSeed(rng) };
    }
    default:
      return state;
  }
}
