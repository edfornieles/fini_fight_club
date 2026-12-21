import type {
  BattleConfig,
  BattleEvent,
  BattleResult,
  BattleRound,
  CoinFamily,
  Fini,
  MarketDirection,
  MarketSignalMap,
  Team,
} from "./types";
import type { RNG } from "./rng";
import { familyMatchupWithPerks } from "./attributes";
import { ALL_COIN_FAMILIES } from "./types";
import { cloneTeam, isTeamWiped, rehydrateTeam } from "./finiFactory";
import { createRng } from "./rng";
import {
  applyPassiveAfterDamage,
  applyPassiveBattleStart,
  applyPassiveBeforeAttack,
  applyPassiveEndOfRound,
  applyPassiveOnDamage,
  applyPassiveOnFaint,
  applyPassiveSwapIfNeeded,
  createPassiveState,
  decideFirstAttacker,
  getEffectiveDefense,
  type PassiveTriggerContext,
} from "./passiveAbilities";
import { strongestFamily } from "./marketSignals";
import {
  attackLine,
  damageLine,
  faintLine,
  familyMarketLine,
  marketTickLine,
} from "./battleLogText";
import { computeXPAwards } from "./xpSystem";

/**
 * The battle engine is pure: same inputs => same outputs. It does NOT
 * mutate the player's persistent roster. The outer game store decides
 * when to fold XP awards back into the saved Finis.
 *
 * Damage formula (per brief):
 *   marketAttackModifier =
 *     1 + momentumScore*0.35 + volatility*volatilityAffinity*0.1
 *   effectiveAttack = strength * marketAttackModifier
 *   effectiveDefense = defense * (direction==="down" ? 1.1 : 1)
 *   damage = max(1, round(effectiveAttack - opponentEffectiveDefense*0.5))
 *
 * Then we apply the BattleConfig's marketInfluence vs statInfluence
 * weighting so the designer can tune how much the market dominates.
 */

/** A called family must clear this momentum to count as a correct read. */
const MARKET_READ_THRESHOLD = 0.1;
/** Attack bonus granted to a side whose market read lands. */
const MARKET_READ_BONUS = 0.15;

// ── Live market drift (round-to-round swings) ──────────────────────────────
/** Max per-round momentum step at volatility 1.0 (random walk amplitude). */
const DRIFT_SCALE = 0.22;
/** How strongly momentum is pulled back toward the opening read each round. */
const DRIFT_REVERSION = 0.12;
/** Minimum |momentum change| in a round before we narrate the swing. */
const TICK_THRESHOLD = 0.07;

function clampMomentum(x: number): number {
  return Math.max(-1, Math.min(1, x));
}

/** Recompute display direction from a (possibly drifted) momentum score. */
function directionFromMomentum(m: number): MarketDirection {
  if (m > 0.07) return "up";
  if (m < -0.07) return "down";
  return "flat";
}

/** Deep copy a signal map so the engine never mutates its inputs. */
function cloneSignals(signals: MarketSignalMap): MarketSignalMap {
  const out = {} as MarketSignalMap;
  for (const fam of ALL_COIN_FAMILIES) out[fam] = { ...signals[fam] };
  return out;
}

/**
 * Advance the live market one round. Each relevant family's momentum takes a
 * seeded random-walk step (bigger for volatile families) plus a gentle pull
 * back toward its opening read, so swings oscillate instead of running away.
 * Mutates `signals` in place; returns the single biggest mover that crossed
 * the narration threshold (so the log stays punchy rather than spammy).
 */
function driftMarket(args: {
  signals: MarketSignalMap;
  opening: Record<CoinFamily, number>;
  families: CoinFamily[];
  rng: RNG;
}): { family: CoinFamily; direction: MarketDirection; momentum: number; delta: number } | null {
  let biggest: {
    family: CoinFamily;
    direction: MarketDirection;
    momentum: number;
    delta: number;
  } | null = null;

  for (const fam of args.families) {
    const sig = args.signals[fam];
    const prev = sig.momentumScore;
    const noise = (args.rng.next() * 2 - 1) * sig.volatility * DRIFT_SCALE;
    const revert = (args.opening[fam] - prev) * DRIFT_REVERSION;
    const next = clampMomentum(prev + noise + revert);
    const delta = next - prev;

    sig.momentumScore = next;
    sig.direction = directionFromMomentum(next);

    if (
      Math.abs(delta) >= TICK_THRESHOLD &&
      (!biggest || Math.abs(delta) > Math.abs(biggest.delta))
    ) {
      biggest = { family: fam, direction: sig.direction, momentum: next, delta };
    }
  }

  return biggest;
}

export function runBattle(args: {
  teamA: Team;
  teamB: Team;
  marketSignals: MarketSignalMap;
  config: BattleConfig;
}): BattleResult {
  const cfg = args.config;
  const rng = createRng(cfg.seed);
  const events: BattleEvent[] = [];
  const rounds: BattleRound[] = [];

  // Always work on clones — never mutate inputs.
  let teamA: Team = rehydrateTeam(args.teamA);
  let teamB: Team = rehydrateTeam(args.teamB);
  // Mutable working copy of the market: when liveMarket is on, its momentum
  // drifts every round (see driftMarket). The damage formula reads momentum
  // per attack, so the swings flow through to damage automatically.
  const signals = cloneSignals(args.marketSignals);
  const battleFamilies = relevantFamilies(teamA, teamB);
  const openingMomentum = {} as Record<CoinFamily, number>;
  for (const fam of ALL_COIN_FAMILIES) {
    openingMomentum[fam] = args.marketSignals[fam].momentumScore;
  }

  const passiveState = createPassiveState();
  const ctx: PassiveTriggerContext = {
    state: passiveState,
    rng,
    signals,
    events,
    enable: cfg.enablePassives,
  };

  events.push({
    type: "BATTLE_START",
    message: `Two teams enter the Finiliar arena. The market opens its mouth.`,
  });

  // Battle-start perk setup (WHALE_ECHO mirrors the strongest enemy, etc).
  applyPassiveBattleStart({ teamA, teamB, ctx });

  // Announce all family signals up front (mythic preamble).
  for (const fam of battleFamilies) {
    const sig = signals[fam];
    events.push({
      type: "FAMILY_MARKET_SIGNAL",
      family: fam,
      signal: sig,
      message: familyMarketLine(sig),
    });
  }

  // Pre-battle market read: did the caller's family actually pump?
  // A correct call grants that side a conviction bonus on attacks.
  let readMultiplierA = 1;
  let readMultiplierB = 1;
  if (cfg.marketRead) {
    const sig = signals[cfg.marketRead.predictedFamily];
    const correct = sig.momentumScore > MARKET_READ_THRESHOLD;
    if (cfg.marketRead.side === "teamA") {
      readMultiplierA = correct ? 1 + MARKET_READ_BONUS : 1;
    } else {
      readMultiplierB = correct ? 1 + MARKET_READ_BONUS : 1;
    }
    events.push({
      type: "MARKET_READ",
      side: cfg.marketRead.side,
      predictedFamily: cfg.marketRead.predictedFamily,
      correct,
      message: correct
        ? `Your read on ${cfg.marketRead.predictedFamily} pays off. Conviction surges through the team (+${Math.round(
            MARKET_READ_BONUS * 100,
          )}% attack).`
        : `Your read on ${cfg.marketRead.predictedFamily} doesn't land. The market shrugs.`,
    });
  }

  const damageByFiniGlobal: Record<string, number> = {};
  let roundNumber = 0;

  while (
    !isTeamWiped(teamA) &&
    !isTeamWiped(teamB) &&
    roundNumber < cfg.maxRounds
  ) {
    roundNumber += 1;
    const roundDmg: Record<string, number> = {};
    const roundFaints: string[] = [];

    events.push({
      type: "ROUND_START",
      roundNumber,
      message: `Round ${roundNumber}.`,
    });

    // Live market: nudge family momentum for this round and narrate the
    // biggest swing. First round keeps the opening read intact so the
    // pre-fight market panel and the read bonus still line up.
    if (cfg.liveMarket && roundNumber > 1) {
      const mover = driftMarket({
        signals,
        opening: openingMomentum,
        families: battleFamilies,
        rng,
      });
      if (mover) {
        events.push({
          type: "MARKET_TICK",
          roundNumber,
          family: mover.family,
          direction: mover.direction,
          momentumScore: mover.momentum,
          delta: mover.delta,
          message: marketTickLine(mover.family, mover.direction, mover.delta),
        });
      }
    }

    // Apply potential UNI Swap at start of round.
    teamA = applyPassiveSwapIfNeeded({ team: teamA, ctx });
    teamB = applyPassiveSwapIfNeeded({ team: teamB, ctx });

    const activeA = teamA.finis.find((f) => !f.fainted && f.currentHealth > 0);
    const activeB = teamB.finis.find((f) => !f.fainted && f.currentHealth > 0);
    if (!activeA || !activeB) break;

    const first = decideFirstAttacker({
      attackerA: activeA,
      attackerB: activeB,
      signals,
      ctx,
      roundNumber,
    });

    const order: ("teamA" | "teamB")[] =
      first === "teamA" ? ["teamA", "teamB"] : ["teamB", "teamA"];

    for (const side of order) {
      if (isTeamWiped(teamA) || isTeamWiped(teamB)) break;
      const attackerTeam = side === "teamA" ? teamA : teamB;
      const defenderTeam = side === "teamA" ? teamB : teamA;
      const attacker = attackerTeam.finis.find(
        (f) => !f.fainted && f.currentHealth > 0,
      );
      const defender = defenderTeam.finis.find(
        (f) => !f.fainted && f.currentHealth > 0,
      );
      if (!attacker || !defender) continue;

      const damage = computeDamage({
        attacker,
        defender,
        signals,
        cfg,
        ctx,
        readMultiplier: side === "teamA" ? readMultiplierA : readMultiplierB,
      });

      // Tracking.
      roundDmg[attacker.id] = (roundDmg[attacker.id] ?? 0) + damage;
      damageByFiniGlobal[attacker.id] =
        (damageByFiniGlobal[attacker.id] ?? 0) + damage;

      events.push({
        type: "ATTACK",
        attackerId: attacker.id,
        defenderId: defender.id,
        damage,
        message: attackLine(attacker, defender, damage),
      });

      // DEFI_DRAIN: attacker permanently shaves 1 defense off whoever it hits.
      if (attacker.specialPerk === "DEFI_DRAIN" && damage > 0) {
        ctx.state.defenseDrain[defender.id] =
          (ctx.state.defenseDrain[defender.id] ?? 0) + 1;
      }
      // RUGGED_PULL: the first hit taken springs a trap, sapping the attacker's
      // strength (−20%) for the rest of the battle.
      if (
        defender.specialPerk === "RUGGED_PULL" &&
        !ctx.state.ruggedTriggered[defender.id]
      ) {
        ctx.state.ruggedTriggered[defender.id] = true;
        const sap = Math.max(1, Math.round(attacker.strength * 0.2));
        ctx.state.strengthMod[attacker.id] =
          (ctx.state.strengthMod[attacker.id] ?? 0) - sap;
        events.push({
          type: "PASSIVE_TRIGGER",
          finiId: defender.id,
          passive: "FEE_BURN",
          message: `${defender.name} RUG-PULLS ${attacker.name} (−${sap} STR for the rest of the fight).`,
        });
      }

      // Apply damage to defender.
      const updatedDefender: Fini = {
        ...defender,
        currentHealth: Math.max(0, defender.currentHealth - damage),
      };
      let remaining = updatedDefender.currentHealth;

      events.push({
        type: "DAMAGE",
        finiId: defender.id,
        amount: damage,
        remainingHealth: remaining,
        message: damageLine(defender, damage, remaining),
      });

      // GENESIS_BLOCK: survive one killing blow, clinging to 1 HP.
      if (
        remaining <= 0 &&
        updatedDefender.mythicalPerk === "GENESIS_BLOCK" &&
        !ctx.state.genesisUsed[updatedDefender.id]
      ) {
        ctx.state.genesisUsed[updatedDefender.id] = true;
        updatedDefender.currentHealth = 1;
        remaining = 1;
        events.push({
          type: "PASSIVE_TRIGGER",
          finiId: updatedDefender.id,
          passive: "DIAMOND_BODY",
          message: `${updatedDefender.name}'s GENESIS BLOCK refuses to die — clings to 1 HP!`,
        });
      }

      // Self-Amend / regen hook (heal after damage).
      if (remaining > 0) {
        const { heal } = applyPassiveAfterDamage({
          defender: updatedDefender,
          ctx,
        });
        if (heal > 0) {
          updatedDefender.currentHealth = Math.min(
            updatedDefender.maxHealth,
            updatedDefender.currentHealth + heal,
          );
        }
      } else {
        updatedDefender.fainted = true;
        roundFaints.push(updatedDefender.id);
        events.push({
          type: "FAINT",
          finiId: updatedDefender.id,
          message: faintLine(updatedDefender),
        });
        applyPassiveOnFaint({ attacker, defender: updatedDefender, ctx });
        // PUMP_SIGNAL: as it falls, it rallies its surviving teammates (+5 STR).
        if (updatedDefender.specialPerk === "PUMP_SIGNAL") {
          const allyTeam = side === "teamA" ? teamB : teamA;
          let rallied = false;
          for (const ally of allyTeam.finis) {
            if (
              ally.id !== updatedDefender.id &&
              !ally.fainted &&
              ally.currentHealth > 0
            ) {
              ctx.state.strengthMod[ally.id] =
                (ctx.state.strengthMod[ally.id] ?? 0) + 5;
              rallied = true;
            }
          }
          if (rallied) {
            events.push({
              type: "PASSIVE_TRIGGER",
              finiId: updatedDefender.id,
              passive: "AVALANCHE",
              message: `${updatedDefender.name} fires a PUMP SIGNAL as it falls — allies +5 STR!`,
            });
          }
        }
      }

      // Substitute updated defender back into its team.
      if (side === "teamA") {
        teamB = substituteFini(teamB, updatedDefender);
      } else {
        teamA = substituteFini(teamA, updatedDefender);
      }

      // BEAR_TRAP: reflect 40% of the damage taken straight back at the attacker.
      if (defender.specialPerk === "BEAR_TRAP" && damage > 0) {
        const reflect = Math.max(1, Math.round(damage * 0.4));
        const hurtAttacker: Fini = {
          ...attacker,
          currentHealth: Math.max(0, attacker.currentHealth - reflect),
        };
        events.push({
          type: "DAMAGE",
          finiId: attacker.id,
          amount: reflect,
          remainingHealth: hurtAttacker.currentHealth,
          message: `${defender.name}'s BEAR TRAP snaps back for ${reflect}.`,
        });
        if (hurtAttacker.currentHealth <= 0) {
          hurtAttacker.fainted = true;
          roundFaints.push(hurtAttacker.id);
          events.push({
            type: "FAINT",
            finiId: hurtAttacker.id,
            message: faintLine(hurtAttacker),
          });
        }
        if (side === "teamA") teamA = substituteFini(teamA, hurtAttacker);
        else teamB = substituteFini(teamB, hurtAttacker);
      }

      // GAS_SURGE: splash 2 damage to every OTHER living enemy.
      if (attacker.specialPerk === "GAS_SURGE") {
        const enemyTeam = side === "teamA" ? teamB : teamA;
        let splashed = false;
        for (const foe of enemyTeam.finis) {
          if (foe.id === defender.id || foe.fainted || foe.currentHealth <= 0)
            continue;
          const splash = 2;
          const hurt: Fini = {
            ...foe,
            currentHealth: Math.max(0, foe.currentHealth - splash),
          };
          splashed = true;
          events.push({
            type: "DAMAGE",
            finiId: foe.id,
            amount: splash,
            remainingHealth: hurt.currentHealth,
            message: `Gas surge splashes ${foe.name} for ${splash}.`,
          });
          if (hurt.currentHealth <= 0) {
            hurt.fainted = true;
            roundFaints.push(hurt.id);
            events.push({
              type: "FAINT",
              finiId: hurt.id,
              message: faintLine(hurt),
            });
          }
          if (side === "teamA") teamB = substituteFini(teamB, hurt);
          else teamA = substituteFini(teamA, hurt);
        }
        if (splashed) {
          events.push({
            type: "PASSIVE_TRIGGER",
            finiId: attacker.id,
            passive: "AVALANCHE",
            message: `${attacker.name}'s GAS SURGE splashes the whole enemy line.`,
          });
        }
      }
    }

    // End-of-round passive ticks.
    const endRound = applyPassiveEndOfRound({
      roundNumber,
      teamA,
      teamB,
      activeA: teamA.finis.find((f) => !f.fainted && f.currentHealth > 0),
      activeB: teamB.finis.find((f) => !f.fainted && f.currentHealth > 0),
      ctx,
    });
    teamA = endRound.teamA;
    teamB = endRound.teamB;

    rounds.push({
      roundNumber,
      damageByFini: roundDmg,
      faintedFiniIds: roundFaints,
    });
  }

  // Decide winner.
  const aWiped = isTeamWiped(teamA);
  const bWiped = isTeamWiped(teamB);

  let winner: "teamA" | "teamB";
  if (aWiped && !bWiped) winner = "teamB";
  else if (bWiped && !aWiped) winner = "teamA";
  else {
    // Tie / round cap reached — go by remaining total HP.
    const hpA = teamA.finis.reduce((s, f) => s + f.currentHealth, 0);
    const hpB = teamB.finis.reduce((s, f) => s + f.currentHealth, 0);
    winner = hpA >= hpB ? "teamA" : "teamB";
  }
  const loser: "teamA" | "teamB" = winner === "teamA" ? "teamB" : "teamA";

  events.push({
    type: "BATTLE_END",
    winner,
    message:
      winner === "teamA"
        ? `${args.teamA.name} survives the market.`
        : `${args.teamB.name} survives the market.`,
  });

  // Summary stats.
  const highestDamageDealerId = Object.entries(damageByFiniGlobal).sort(
    (a, b) => b[1] - a[1],
  )[0]?.[0];

  const strongestMarket: CoinFamily = strongestFamily(signals);

  // "Best Fini": survivor on the winning team with highest damage dealt,
  // else best survivor by HP fraction.
  const winningFinis = winner === "teamA" ? teamA.finis : teamB.finis;
  const bestSurvivor = [...winningFinis]
    .filter((f) => !f.fainted && f.currentHealth > 0)
    .sort(
      (a, b) =>
        (damageByFiniGlobal[b.id] ?? 0) - (damageByFiniGlobal[a.id] ?? 0),
    )[0];
  const bestFiniId =
    bestSurvivor?.id ?? highestDamageDealerId ?? winningFinis[0]!.id;

  const partial: BattleResult = {
    winner,
    loser,
    rounds,
    events,
    finalTeams: {
      teamA: teamA.finis.map((f) => ({ ...f })),
      teamB: teamB.finis.map((f) => ({ ...f })),
    },
    xpAwards: [],
    levelUps: [],
    summary: {
      totalRounds: rounds.length,
      bestFiniId,
      strongestMarketFamily: strongestMarket,
      highestDamageDealerId,
    },
  };

  // XP awards — only when enableXP is true. Death Mode events get
  // appended later by the caller (so the engine stays pure of ownership
  // concerns).
  if (cfg.enableXP) {
    partial.xpAwards = computeXPAwards({
      result: partial,
      teamA: args.teamA,
      teamB: args.teamB,
    });
  }

  return partial;
}

function relevantFamilies(teamA: Team, teamB: Team): CoinFamily[] {
  const set = new Set<CoinFamily>();
  for (const f of [...teamA.finis, ...teamB.finis]) set.add(f.family);
  // Keep canonical order.
  return ALL_COIN_FAMILIES.filter((fam) => set.has(fam));
}

function substituteFini(team: Team, updated: Fini): Team {
  const idx = team.finis.findIndex((f) => f.id === updated.id);
  if (idx < 0) return team;
  const next = [...team.finis] as Team["finis"];
  next[idx] = updated;
  return { ...team, finis: next };
}

function computeDamage(args: {
  attacker: Fini;
  defender: Fini;
  signals: MarketSignalMap;
  cfg: BattleConfig;
  ctx: PassiveTriggerContext;
  readMultiplier: number;
}): number {
  const { attacker, defender, signals, cfg, ctx, readMultiplier } = args;

  // Passive: before-attack modifiers.
  const beforeAtk = applyPassiveBeforeAttack({ attacker, defender, ctx });
  const beforeDef = applyPassiveOnDamage({
    attacker,
    defender,
    incomingDamage: 0,
    ctx,
  });

  // COLD_WALLET (and any future negation) — the defence hook can null a hit.
  if (beforeDef.damageOverride !== undefined) {
    return Math.max(0, Math.round(beforeDef.damageOverride));
  }

  const sigAtk = signals[attacker.family];
  const sigDef = signals[defender.family];

  let marketAttackModifier =
    1 +
    sigAtk.momentumScore * 0.35 +
    sigAtk.volatility * attacker.volatilityAffinity * 0.1;

  // Perk reshaping of the market modifier (deviation from the 1.0 baseline):
  //   LEVERAGE_TRADE doubles it both ways, PAPER_HANDS deepens penalties,
  //   STABLECOIN ignores the market entirely.
  if (attacker.specialPerk === "STABLECOIN") {
    marketAttackModifier = 1;
  } else {
    if (attacker.specialPerk === "LEVERAGE_TRADE") {
      marketAttackModifier = 1 + (marketAttackModifier - 1) * 2;
    }
    if (attacker.specialPerk === "PAPER_HANDS" && marketAttackModifier < 1) {
      marketAttackModifier = 1 + (marketAttackModifier - 1) * 1.2;
    }
  }

  const effectiveAttack =
    attacker.strength *
    marketAttackModifier *
    beforeAtk.attackMultiplier *
    readMultiplier;

  const baseDefense = getEffectiveDefense(defender, ctx);
  // STABLECOIN defenders also shrug off the red-candle defence wobble.
  const defenseDirMult =
    defender.specialPerk === "STABLECOIN"
      ? 1
      : sigDef.direction === "down"
        ? 1.1
        : 1;
  const effectiveDefense =
    baseDefense * defenseDirMult * beforeDef.defenseMultiplier;

  // Raw market+stat damage from the brief's formula.
  const rawMarketStat =
    effectiveAttack - effectiveDefense * 0.5 + beforeAtk.bonusDamage;

  // Pure-stat baseline so config can re-weight market vs stat influence.
  // pureStat = strength - defense*0.5 (no market multipliers).
  const pureStat = attacker.strength - defender.defense * 0.5;

  // Weighted combo: market influence dominates, but stats matter.
  const m = clamp01(cfg.marketInfluence);
  const s = clamp01(cfg.statInfluence);
  const totalW = m + s || 1;

  let damage = (rawMarketStat * m + pureStat * s) / totalW;

  // Tiny chaos contribution from attacker cuteness.
  const chaos = (ctx.rng.next() - 0.5) * (attacker.cuteness * 0.6);
  damage += chaos;

  // Level scaling: +5% damage per level above 1.
  damage *= 1 + (attacker.level - 1) * 0.05;

  // Family counter-triangle (×0.9–1.1 soft advantage/disadvantage).
  // NAKAMOTO mythical makes a Fini immune to counter penalties.
  const nakamatoActive = defender.mythicalPerk === "NAKAMOTO";
  if (!nakamatoActive) {
    const matchupMult = familyMatchupWithPerks(
      attacker.family,
      attacker.specialPerk,
      defender.family,
    );
    damage *= matchupMult;
  }

  return Math.max(1, Math.round(damage));
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

// ─────────────────────────────────────────────────────────────────────────
// Convenience exports used by store/tests
// ─────────────────────────────────────────────────────────────────────────

export function quickBattle(args: {
  teamA: Team;
  teamB: Team;
  signals: MarketSignalMap;
  seed?: number;
}): BattleResult {
  return runBattle({
    teamA: cloneTeam(args.teamA),
    teamB: cloneTeam(args.teamB),
    marketSignals: args.signals,
    config: {
      mode: "FREE",
      battleWindow: "1h",
      maxRounds: 30,
      marketInfluence: 0.65,
      statInfluence: 0.35,
      enablePassives: true,
      enableXP: true,
      liveMarket: true,
      seed: args.seed,
    },
  });
}
