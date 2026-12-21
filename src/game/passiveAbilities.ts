import type {
  BattleEvent,
  Fini,
  MarketSignal,
  MarketSignalMap,
  PassiveAbility,
  Team,
} from "./types";
import type { RNG } from "./rng";

/**
 * Passive abilities live in a per-battle state map so they can track
 * things like "Compound has gained +N strength this fight" or
 * "Self-Amend already used its single heal".
 *
 * The engine is pure: it threads a PassiveState object through each
 * hook function and writes BattleEvents when something triggers.
 */
export type PassiveState = {
  // ETH Compound — count rounds where the Fini was alive.
  compoundRoundsAlive: Record<string, number>;
  compoundBonusStrength: Record<string, number>;

  // UNI Swap — one position swap per battle.
  swapUsed: Record<string, boolean>;

  // XTZ Self-Amend — one heal per battle.
  selfAmendUsed: Record<string, boolean>;

  // AVAX Avalanche — bonus damage next attack after a faint.
  avalancheBonus: Record<string, number>;

  // BNB Fee Burn — accumulated defense reduction applied to opponent.
  feeBurnDefenseDebuff: Record<string, number>;

  // MATIC Scaling — accumulated speed/defense bonus.
  scalingBonus: Record<string, { speed: number; defense: number }>;

  // ── Special / Mythical perk runtime state ──────────────────────────────────
  /** Flat strength delta from perks (rugged-pull debuff -, pump rally +, whale echo +). */
  strengthMod: Record<string, number>;
  /** Flat defense stolen FROM this fini (DEFI_DRAIN victims). */
  defenseDrain: Record<string, number>;
  /** MOON_SHOT latched on once HP dropped ≤40%. */
  moonShotActive: Record<string, boolean>;
  /** HALVENING is live this round (set each end-of-round). */
  halveningActive: Record<string, boolean>;
  /** BLOCK_REWARD live (last fini standing on its team). */
  blockRewardActive: Record<string, boolean>;
  /** COLD_WALLET hits absorbed so far (first 3 = 0 damage). */
  coldWalletHits: Record<string, number>;
  /** GENESIS_BLOCK already spent its one killing-blow save. */
  genesisUsed: Record<string, boolean>;
  /** RUGGED_PULL already sprung its first-hit debuff. */
  ruggedTriggered: Record<string, boolean>;
  /** WHALE_ECHO mirrored-strength bonus + rounds remaining. */
  whaleEchoBonus: Record<string, number>;
  whaleEchoRoundsLeft: Record<string, number>;
  /** WHALE_ECHO setup already ran at battle start. */
  whaleEchoReady: Record<string, boolean>;
};

export function createPassiveState(): PassiveState {
  return {
    compoundRoundsAlive: {},
    compoundBonusStrength: {},
    swapUsed: {},
    selfAmendUsed: {},
    avalancheBonus: {},
    feeBurnDefenseDebuff: {},
    scalingBonus: {},
    strengthMod: {},
    defenseDrain: {},
    moonShotActive: {},
    halveningActive: {},
    blockRewardActive: {},
    coldWalletHits: {},
    genesisUsed: {},
    ruggedTriggered: {},
    whaleEchoBonus: {},
    whaleEchoRoundsLeft: {},
    whaleEchoReady: {},
  };
}

export type PassiveTriggerContext = {
  state: PassiveState;
  rng: RNG;
  signals: MarketSignalMap;
  events: BattleEvent[];
  enable: boolean;
};

function pushTrigger(
  events: BattleEvent[],
  fini: Fini,
  passive: PassiveAbility,
  message: string,
): void {
  events.push({ type: "PASSIVE_TRIGGER", finiId: fini.id, passive, message });
}

/**
 * Returns an "effective attack" multiplier and any damage bonus from
 * passives. Called when this Fini is about to attack.
 */
export function applyPassiveBeforeAttack(args: {
  attacker: Fini;
  defender: Fini;
  ctx: PassiveTriggerContext;
}): { attackMultiplier: number; bonusDamage: number } {
  const { attacker, ctx } = args;
  if (!ctx.enable) return { attackMultiplier: 1, bonusDamage: 0 };
  let multiplier = 1;
  let bonus = 0;

  switch (attacker.passiveAbility) {
    case "COMPOUND": {
      const comp = ctx.state.compoundBonusStrength[attacker.id] ?? 0;
      if (comp > 0) bonus += comp;
      break;
    }
    case "HIGH_THROUGHPUT": {
      const sig = ctx.signals[attacker.family];
      if (sig.direction === "up") {
        multiplier *= 1 + 0.15 + sig.momentumScore * 0.2;
        pushTrigger(
          ctx.events,
          attacker,
          "HIGH_THROUGHPUT",
          `${attacker.name} surges with throughput, riding the green candle.`,
        );
      }
      break;
    }
    case "MEME_SPIKE": {
      const sig = ctx.signals[attacker.family];
      const chance = 0.15 + sig.volatility * 0.45;
      if (ctx.rng.chance(chance)) {
        const memeBonus = Math.round(2 + sig.volatility * 4);
        bonus += memeBonus;
        pushTrigger(
          ctx.events,
          attacker,
          "MEME_SPIKE",
          `${attacker.name} meme-spikes and laughs (+${memeBonus} damage).`,
        );
      }
      break;
    }
    case "AVALANCHE": {
      const ava = ctx.state.avalancheBonus[attacker.id] ?? 0;
      if (ava > 0) {
        bonus += ava;
        ctx.state.avalancheBonus[attacker.id] = 0;
        pushTrigger(
          ctx.events,
          attacker,
          "AVALANCHE",
          `${attacker.name} snowballs into a bigger hit (+${ava}).`,
        );
      }
      break;
    }
    default:
      break;
  }

  // ── Special / Mythical perk OFFENCE (intrinsic trait powers) ───────────────
  // Flat strength deltas accrued by other perks (rugged debuff, pump rally,
  // whale-echo mirror) feed straight into bonus damage.
  bonus += ctx.state.strengthMod[attacker.id] ?? 0;

  switch (attacker.specialPerk) {
    case "MOON_SHOT": {
      // Latches on the first time HP drops to ≤40%, stays for the rest of fight.
      if (
        ctx.state.moonShotActive[attacker.id] ||
        attacker.currentHealth <= attacker.maxHealth * 0.4
      ) {
        if (!ctx.state.moonShotActive[attacker.id]) {
          ctx.state.moonShotActive[attacker.id] = true;
          pushTrigger(ctx.events, attacker, "MEME_SPIKE", `${attacker.name} MOON SHOTS — +50% power for the rest of the fight!`);
        }
        multiplier *= 1.5;
      }
      break;
    }
    case "HALVENING":
      // Every other round, strength doubles (flag set at end-of-round).
      if (ctx.state.halveningActive[attacker.id]) {
        multiplier *= 2;
        pushTrigger(ctx.events, attacker, "MEME_SPIKE", `${attacker.name} hits a HALVENING — strength doubles this round!`);
      }
      break;
    case "BLOCK_REWARD":
      // Last Fini standing on its team fights harder.
      if (ctx.state.blockRewardActive[attacker.id]) bonus += 3;
      break;
    // GAS_SURGE splash, DEFI_DRAIN steal and the WHALE_ECHO setup are resolved
    // in the engine's hit loop / battle-start hook, not as a flat attack bonus.
    default: break;
  }
  if (attacker.mythicalPerk === "THE_MERGE") multiplier *= 1.25; // absorbed power
  if (attacker.mythicalPerk === "NAKAMOTO") bonus += 2;          // dominant presence

  return { attackMultiplier: multiplier, bonusDamage: bonus };
}

/**
 * Returns an "effective defense" multiplier for the defender.
 * Called when this Fini is about to take damage.
 */
export function applyPassiveOnDamage(args: {
  attacker: Fini;
  defender: Fini;
  incomingDamage: number;
  ctx: PassiveTriggerContext;
}): { defenseMultiplier: number; damageOverride?: number } {
  const { defender, ctx } = args;
  if (!ctx.enable) return { defenseMultiplier: 1 };
  let multiplier = 1;
  let damageOverride: number | undefined;

  switch (defender.passiveAbility) {
    case "DIAMOND_BODY": {
      // defenseMultiplier scales effective defence: >1 = MORE defence = LESS
      // damage. (Was 0.7/0.92 which inverted the effect — diamonds took MORE.)
      const sig = ctx.signals[defender.family];
      if (sig.direction === "down") {
        multiplier *= 1.45;
        pushTrigger(
          ctx.events,
          defender,
          "DIAMOND_BODY",
          `${defender.name} turns to diamond under the red wick.`,
        );
      } else {
        multiplier *= 1.1;
      }
      break;
    }
    case "ORACLE": {
      const sig = ctx.signals[defender.family];
      if (sig.direction === "down" || sig.volatility > 0.6) {
        multiplier *= 1.25;
        pushTrigger(
          ctx.events,
          defender,
          "ORACLE",
          `${defender.name}'s oracle trembles and softens the blow.`,
        );
      }
      break;
    }
    default:
      break;
  }

  // ── Special / Mythical perk DEFENCE (>1 multiplier = more effective defence,
  //    i.e. less damage taken). Intrinsic trait powers. ──────────────────────
  switch (defender.specialPerk) {
    case "DIAMOND_HANDS": {
      const sig = ctx.signals[defender.family];
      multiplier *= sig.direction === "down" ? 1.5 : 1.2; // immune-ish to red candles
      break;
    }
    case "COLD_WALLET": {
      // Air-gapped: the first 3 hits taken deal 0 damage outright.
      const hits = ctx.state.coldWalletHits[defender.id] ?? 0;
      if (hits < 3) {
        ctx.state.coldWalletHits[defender.id] = hits + 1;
        damageOverride = 0;
        pushTrigger(ctx.events, defender, "DIAMOND_BODY", `${defender.name}'s COLD WALLET absorbs the hit (${2 - hits} left).`);
      } else {
        multiplier *= 1.2; // still hardened afterwards
      }
      break;
    }
    case "BEAR_TRAP":   multiplier *= 1.15; break; // light armor; reflect is the real bite
    case "RUGGED_PULL": multiplier *= 1.15; break;
    default: break;
  }
  if (defender.mythicalPerk === "GENESIS_BLOCK") multiplier *= 1.5; // near-unkillable

  return { defenseMultiplier: multiplier, damageOverride };
}

/**
 * Hook called immediately after damage is applied to a Fini that did
 * NOT faint. XTZ Self-Amend uses this to heal once per battle.
 */
export function applyPassiveAfterDamage(args: {
  defender: Fini;
  ctx: PassiveTriggerContext;
}): { heal: number } {
  const { defender, ctx } = args;
  if (!ctx.enable) return { heal: 0 };
  if (defender.passiveAbility === "SELF_AMEND") {
    if (!ctx.state.selfAmendUsed[defender.id]) {
      ctx.state.selfAmendUsed[defender.id] = true;
      const heal = Math.min(
        defender.maxHealth - defender.currentHealth,
        Math.round(defender.maxHealth * 0.2),
      );
      if (heal > 0) {
        pushTrigger(
          ctx.events,
          defender,
          "SELF_AMEND",
          `${defender.name} self-amends and patches itself (+${heal} HP).`,
        );
        return { heal };
      }
    }
  }
  // Special regen perks — steady drip-heal after surviving a hit.
  if (defender.specialPerk === "LIQUIDITY_POOL" || defender.specialPerk === "YIELD_FARM") {
    const heal = Math.min(defender.maxHealth - defender.currentHealth, 2);
    if (heal > 0) return { heal };
  }
  return { heal: 0 };
}

/**
 * Hook called after an attacker successfully causes a faint.
 * AVAX Avalanche queues a bonus for next round.
 */
export function applyPassiveOnFaint(args: {
  attacker: Fini;
  defender: Fini;
  ctx: PassiveTriggerContext;
}): void {
  const { attacker, ctx } = args;
  if (!ctx.enable) return;
  if (attacker.passiveAbility === "AVALANCHE") {
    const cur = ctx.state.avalancheBonus[attacker.id] ?? 0;
    ctx.state.avalancheBonus[attacker.id] = cur + 3;
    pushTrigger(
      ctx.events,
      attacker,
      "AVALANCHE",
      `${attacker.name} feels the snowball coming on.`,
    );
  }
}

/**
 * End-of-round hook. Compound grows +1 strength every 2 rounds.
 * MATIC Scaling accrues speed/defense each round. BNB Fee Burn
 * tags the opposing active fini with a defense debuff.
 *
 * Returns possibly-mutated Finis to substitute into teams.
 */
export function applyPassiveEndOfRound(args: {
  roundNumber: number;
  teamA: Team;
  teamB: Team;
  activeA: Fini | undefined;
  activeB: Fini | undefined;
  ctx: PassiveTriggerContext;
}): { teamA: Team; teamB: Team } {
  const { teamA, teamB, roundNumber, ctx, activeA, activeB } = args;
  if (!ctx.enable) return { teamA, teamB };

  const nextA = teamA;
  const nextB = teamB;

  // Compound: increment counter for all alive Finis, every 2 rounds +1 STR.
  for (const f of [...teamA.finis, ...teamB.finis]) {
    if (f.passiveAbility !== "COMPOUND") continue;
    if (f.fainted || f.currentHealth <= 0) continue;
    const cur = ctx.state.compoundRoundsAlive[f.id] ?? 0;
    const next = cur + 1;
    ctx.state.compoundRoundsAlive[f.id] = next;
    if (next % 2 === 0) {
      const bonus = (ctx.state.compoundBonusStrength[f.id] ?? 0) + 1;
      ctx.state.compoundBonusStrength[f.id] = bonus;
      pushTrigger(
        ctx.events,
        f,
        "COMPOUND",
        `${f.name} compounds (+1 strength, total +${bonus}).`,
      );
    }
  }

  // MATIC Scaling: speed + defense climbs slowly.
  for (const team of [nextA, nextB]) {
    for (const f of team.finis) {
      if (f.passiveAbility !== "SCALING") continue;
      if (f.fainted || f.currentHealth <= 0) continue;
      const cur = ctx.state.scalingBonus[f.id] ?? { speed: 0, defense: 0 };
      const next = {
        speed: cur.speed + (roundNumber % 2 === 0 ? 1 : 0),
        defense: cur.defense + (roundNumber % 3 === 0 ? 1 : 0),
      };
      if (next.speed > cur.speed || next.defense > cur.defense) {
        ctx.state.scalingBonus[f.id] = next;
        pushTrigger(
          ctx.events,
          f,
          "SCALING",
          `${f.name} scales up (+${next.speed - cur.speed} SPD, +${
            next.defense - cur.defense
          } DEF).`,
        );
      }
    }
  }

  // BNB Fee Burn: weakens the opposing active Fini each round.
  if (activeA && activeA.passiveAbility === "FEE_BURN" && activeB) {
    ctx.state.feeBurnDefenseDebuff[activeB.id] =
      (ctx.state.feeBurnDefenseDebuff[activeB.id] ?? 0) + 1;
    pushTrigger(
      ctx.events,
      activeA,
      "FEE_BURN",
      `${activeA.name} burns fees off ${activeB.name}'s defense.`,
    );
  }
  if (activeB && activeB.passiveAbility === "FEE_BURN" && activeA) {
    ctx.state.feeBurnDefenseDebuff[activeA.id] =
      (ctx.state.feeBurnDefenseDebuff[activeA.id] ?? 0) + 1;
    pushTrigger(
      ctx.events,
      activeB,
      "FEE_BURN",
      `${activeB.name} burns fees off ${activeA.name}'s defense.`,
    );
  }

  // ── Special-perk ramps / flags evaluated once per round ─────────────────────
  for (const f of [...teamA.finis, ...teamB.finis]) {
    if (f.fainted || f.currentHealth <= 0) continue;
    // YIELD_FARM: +1 strength per round survived, capped at +5.
    if (f.specialPerk === "YIELD_FARM") {
      const cur = ctx.state.strengthMod[f.id] ?? 0;
      if (cur < 5) {
        ctx.state.strengthMod[f.id] = cur + 1;
        pushTrigger(ctx.events, f, "COMPOUND", `${f.name} yield-farms (+1 STR, total +${cur + 1}).`);
      }
    }
    // HALVENING: doubles strength on alternate rounds (arm it for the next one).
    if (f.specialPerk === "HALVENING") {
      ctx.state.halveningActive[f.id] = (roundNumber + 1) % 2 === 0;
    }
    // WHALE_ECHO: tick the mirror down; drop the bonus when the 3 rounds lapse.
    if (
      f.specialPerk === "WHALE_ECHO" &&
      (ctx.state.whaleEchoRoundsLeft[f.id] ?? 0) > 0
    ) {
      const left = (ctx.state.whaleEchoRoundsLeft[f.id] ?? 0) - 1;
      ctx.state.whaleEchoRoundsLeft[f.id] = left;
      if (left <= 0) {
        ctx.state.strengthMod[f.id] =
          (ctx.state.strengthMod[f.id] ?? 0) - (ctx.state.whaleEchoBonus[f.id] ?? 0);
        ctx.state.whaleEchoBonus[f.id] = 0;
      }
    }
  }

  // BLOCK_REWARD: live only while its owner is the last Fini standing.
  for (const team of [teamA, teamB]) {
    const alive = team.finis.filter((f) => !f.fainted && f.currentHealth > 0);
    for (const f of team.finis) {
      if (f.specialPerk === "BLOCK_REWARD") {
        ctx.state.blockRewardActive[f.id] =
          alive.length === 1 && alive[0]?.id === f.id;
      }
    }
  }

  // Per-round regen: LIQUIDITY_POOL (+2) and NFT_ROYALTY (+1) top up HP.
  const regen = (f: Fini): Fini => {
    if (f.fainted || f.currentHealth <= 0) return f;
    let hp = f.currentHealth;
    if (f.specialPerk === "LIQUIDITY_POOL") hp = Math.min(f.maxHealth, hp + 2);
    if (f.specialPerk === "NFT_ROYALTY") hp = Math.min(f.maxHealth, hp + 1);
    return hp !== f.currentHealth ? { ...f, currentHealth: hp } : f;
  };
  const outA: Team = { ...nextA, finis: nextA.finis.map(regen) as Team["finis"] };
  const outB: Team = { ...nextB, finis: nextB.finis.map(regen) as Team["finis"] };

  return { teamA: outA, teamB: outB };
}

/**
 * UNI Swap: if low health, swap position with the next teammate.
 * Returns a possibly-reordered team. Called before the team's active
 * Fini attacks.
 */
export function applyPassiveSwapIfNeeded(args: {
  team: Team;
  ctx: PassiveTriggerContext;
}): Team {
  const { team, ctx } = args;
  if (!ctx.enable) return team;

  const activeIdx = team.finis.findIndex(
    (f) => !f.fainted && f.currentHealth > 0,
  );
  if (activeIdx < 0) return team;
  const active = team.finis[activeIdx]!;
  if (active.passiveAbility !== "SWAP") return team;
  if (ctx.state.swapUsed[active.id]) return team;
  if (active.currentHealth > active.maxHealth * 0.35) return team;

  // Find next alive teammate after active.
  for (let i = activeIdx + 1; i < team.finis.length; i++) {
    const candidate = team.finis[i]!;
    if (!candidate.fainted && candidate.currentHealth > 0) {
      ctx.state.swapUsed[active.id] = true;
      const next = [...team.finis] as Team["finis"];
      next[activeIdx] = candidate;
      next[i] = active;
      pushTrigger(
        ctx.events,
        active,
        "SWAP",
        `${active.name} swaps with ${candidate.name} — fluid liquidity.`,
      );
      return { ...team, finis: next };
    }
  }
  return team;
}

/** Speed boost from MATIC Scaling. Adds to base speed when picking turn order. */
export function getEffectiveSpeed(fini: Fini, ctx: PassiveTriggerContext): number {
  const bonus = ctx.state.scalingBonus[fini.id]?.speed ?? 0;
  return fini.speed + bonus;
}

/** Defense modifier including MATIC Scaling, BNB Fee Burn and DEFI_DRAIN theft. */
export function getEffectiveDefense(fini: Fini, ctx: PassiveTriggerContext): number {
  const scaling = ctx.state.scalingBonus[fini.id]?.defense ?? 0;
  const debuff = ctx.state.feeBurnDefenseDebuff[fini.id] ?? 0;
  const drained = ctx.state.defenseDrain[fini.id] ?? 0;
  return Math.max(0, fini.defense + scaling - debuff - drained);
}

/**
 * Battle-start hook for perks that need both rosters once. WHALE_ECHO mirrors
 * the single highest enemy strength for its first 3 rounds.
 */
export function applyPassiveBattleStart(args: {
  teamA: Team;
  teamB: Team;
  ctx: PassiveTriggerContext;
}): void {
  const { teamA, teamB, ctx } = args;
  if (!ctx.enable) return;
  const sides: Array<{ own: Fini[]; foes: Fini[] }> = [
    { own: teamA.finis, foes: teamB.finis },
    { own: teamB.finis, foes: teamA.finis },
  ];
  for (const { own, foes } of sides) {
    for (const f of own) {
      if (f.specialPerk !== "WHALE_ECHO" || ctx.state.whaleEchoReady[f.id]) continue;
      ctx.state.whaleEchoReady[f.id] = true;
      const topFoe = foes.reduce((m, x) => Math.max(m, x.strength), 0);
      const bonus = Math.max(0, topFoe - f.strength);
      if (bonus > 0) {
        ctx.state.whaleEchoBonus[f.id] = bonus;
        ctx.state.whaleEchoRoundsLeft[f.id] = 3;
        ctx.state.strengthMod[f.id] = (ctx.state.strengthMod[f.id] ?? 0) + bonus;
        pushTrigger(ctx.events, f, "DIAMOND_BODY", `${f.name} WHALE-ECHOES the strongest enemy (+${bonus} STR for 3 rounds).`);
      }
    }
  }
}

/**
 * Helper: family of available signals plus SOL nudge to attack order.
 * Returns "first attacker" team key.
 */
export function decideFirstAttacker(args: {
  attackerA: Fini;
  attackerB: Fini;
  signals: MarketSignalMap;
  ctx: PassiveTriggerContext;
  roundNumber?: number;
}): "teamA" | "teamB" {
  const { attackerA, attackerB, signals, ctx } = args;
  const round = args.roundNumber ?? 1;

  // FRONT_RUN always acts first; FLASH_LOAN jumps the queue in round 1 only.
  // (If both sides have a first-strike claim they cancel and fall to speed.)
  const aFirst =
    attackerA.specialPerk === "FRONT_RUN" ||
    (attackerA.specialPerk === "FLASH_LOAN" && round === 1);
  const bFirst =
    attackerB.specialPerk === "FRONT_RUN" ||
    (attackerB.specialPerk === "FLASH_LOAN" && round === 1);
  if (aFirst && !bFirst) return "teamA";
  if (bFirst && !aFirst) return "teamB";

  let speedA = getEffectiveSpeed(attackerA, ctx);
  let speedB = getEffectiveSpeed(attackerB, ctx);

  // SOL High Throughput: extra chance to attack first when positive momentum.
  if (attackerA.passiveAbility === "HIGH_THROUGHPUT") {
    const sig: MarketSignal = signals[attackerA.family];
    if (sig.direction === "up") speedA += 2 + sig.momentumScore * 2;
  }
  if (attackerB.passiveAbility === "HIGH_THROUGHPUT") {
    const sig: MarketSignal = signals[attackerB.family];
    if (sig.direction === "up") speedB += 2 + sig.momentumScore * 2;
  }

  // Market momentum nudges speed slightly so green candles act first.
  speedA += signals[attackerA.family].momentumScore * 1.5;
  speedB += signals[attackerB.family].momentumScore * 1.5;

  // Tiny random jitter avoids deterministic ties.
  speedA += ctx.rng.range(0, 0.5);
  speedB += ctx.rng.range(0, 0.5);

  return speedA >= speedB ? "teamA" : "teamB";
}
