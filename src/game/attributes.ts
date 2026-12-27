/**
 * Deterministic trait → battle stats mapper.
 *
 * Every Fini's stats flow from its traits in a publicly-known,
 * immutable formula. Same token always yields the same stats. No rerolls.
 *
 * Pipeline:
 *   1. Family base block  (archetype lean)
 *   2. × Frequency multiplier  (rarity budget, modest spread)
 *   3. + Clan stat lean  (via hash-assigned passive bucket)
 *   4. + Token jitter  (±0–1 on one stat so clones differ slightly)
 *   5. + Special perk stat mods  (rare intrinsic upgrade)
 *   6. + Mythical perk stat mods  (legendary — only 3 in 10 k tokens)
 *
 * The family counter-triangle is a separate multiplier applied in the
 * battle engine via familyMatchup(). It does NOT touch base stats.
 */

import type {
  BattleStatBlock,
  CoinFamily,
  FiniFrequency,
  FiniTraits,
  MythicalPerkId,
  PassiveAbility,
  SpecialPerkId,
} from "./types";

// ─────────────────────────────────────────────────────────────────────────
// 1. Family base blocks
//    Budget target: ~30 points (str+hp+spd+def) for most families.
//    BTC is intentionally higher (~38) because all-in tank; that spread
//    is balanced by the counter-triangle.
// ─────────────────────────────────────────────────────────────────────────

type FamilyBase = {
  str: number;
  hp: number;
  spd: number;
  def: number;
  volAff: number;
  cute: number;
  passive: PassiveAbility;
  archetype: string; // for documentation / UI tooltip
};

const FAMILY_BASE: Record<CoinFamily, FamilyBase> = {
  // TANK — high HP/defense, slow. Immovable. Wins long battles.
  BTC: { str: 5, hp: 24, spd: 2, def: 7, volAff: 0.15, cute: 0.45, passive: "DIAMOND_BODY", archetype: "Tank" },
  // BALANCED — no hard weakness, compound growth over long fights.
  ETH: { str: 5, hp: 18, spd: 4, def: 4, volAff: 0.40, cute: 0.65, passive: "COMPOUND", archetype: "Balanced" },
  // SPEED — high speed and attack, paper-thin defense. Glass cannon.
  SOL: { str: 7, hp: 13, spd: 9, def: 2, volAff: 0.75, cute: 0.55, passive: "HIGH_THROUGHPUT", archetype: "Speed" },
  // VOLATILE — highest volatility affinity; swingy, high risk.
  DOGE: { str: 6, hp: 16, spd: 5, def: 2, volAff: 0.95, cute: 1.00, passive: "MEME_SPIKE", archetype: "Wild card" },
  // SUPPORT — oracle passive; helps the team.
  LINK: { str: 4, hp: 17, spd: 4, def: 5, volAff: 0.35, cute: 0.60, passive: "ORACLE", archetype: "Support" },
  // DISRUPTOR — mid stats, disrupts enemy positioning and passives.
  UNI: { str: 6, hp: 14, spd: 6, def: 3, volAff: 0.55, cute: 0.70, passive: "SWAP", archetype: "Disruptor" },
  // AGGRESSOR — snowballing attacker; wins when it gets going.
  AVAX: { str: 7, hp: 14, spd: 5, def: 3, volAff: 0.60, cute: 0.50, passive: "AVALANCHE", archetype: "Aggressor" },
  // ECONOMY — resource attrition; whittles down enemy defenses over time.
  BNB: { str: 5, hp: 16, spd: 4, def: 4, volAff: 0.40, cute: 0.45, passive: "FEE_BURN", archetype: "Grinder" },
  // SCALER — weak at lv1, strongest at high levels; rewards investment.
  MATIC: { str: 4, hp: 15, spd: 5, def: 4, volAff: 0.45, cute: 0.55, passive: "SCALING", archetype: "Scaler" },
  // ADAPTIVE — mirrors and adjusts; hard to fully counter.
  XTZ: { str: 5, hp: 16, spd: 4, def: 5, volAff: 0.30, cute: 0.60, passive: "SELF_AMEND", archetype: "Adaptive" },
};

// ─────────────────────────────────────────────────────────────────────────
// 2. Frequency multiplier (rarity → stat budget)
//    Max spread is ×1.30 at Monthly vs ×1.00 at Hourly.
//    Intentionally modest: a monthly Fini is stronger, not unbeatable.
// ─────────────────────────────────────────────────────────────────────────

const FREQ_MULT: Record<FiniFrequency, number> = {
  Hourly: 1.00,
  Daily: 1.07,
  "Twice-Daily": 1.14,
  Weekly: 1.21,
  Monthly: 1.30,
};

// ─────────────────────────────────────────────────────────────────────────
// 3. Clan → passive override + stat lean
//    146 clans hash-map to 10 passive buckets. Each bucket gives a small
//    lean (before frequency scaling so the lean itself also scales).
//    The clan's passive may differ from the family default — owning a
//    DOGE with a COMPOUND clan gives a unique DOGE that compounds instead
//    of meme-spiking, changing how you play it.
// ─────────────────────────────────────────────────────────────────────────

type ClanLean = {
  passive: PassiveAbility;
  dStr: number;
  dHp: number;
  dSpd: number;
  dDef: number;
  dVolAff: number;
};

// Each lean is deliberately small: specialist, not dominant.
const CLAN_LEANS: ClanLean[] = [
  // 0 → DIAMOND_BODY clans: defender profile — more wall, less speed
  { passive: "DIAMOND_BODY", dStr: 0, dHp: 2, dSpd: -1, dDef: 2, dVolAff: -0.05 },
  // 1 → COMPOUND clans: slow growth — more hp, more str, gives up speed
  { passive: "COMPOUND", dStr: 1, dHp: 2, dSpd: -1, dDef: 0, dVolAff: 0.00 },
  // 2 → HIGH_THROUGHPUT clans: fast striker — speed + str, thin hp
  { passive: "HIGH_THROUGHPUT", dStr: 1, dHp: -2, dSpd: 2, dDef: 0, dVolAff: 0.05 },
  // 3 → MEME_SPIKE clans: high variance — big str, more volatile, fragile
  { passive: "MEME_SPIKE", dStr: 2, dHp: 0, dSpd: 0, dDef: -1, dVolAff: 0.10 },
  // 4 → ORACLE clans: tanky support — more hp, slight defense, less str
  { passive: "ORACLE", dStr: -1, dHp: 2, dSpd: 0, dDef: 1, dVolAff: -0.05 },
  // 5 → SWAP clans: nimble disruptor — balanced speed+def at cost of str
  { passive: "SWAP", dStr: -1, dHp: 0, dSpd: 1, dDef: 1, dVolAff: 0.00 },
  // 6 → AVALANCHE clans: pure aggressor — str + spd, paper defense
  { passive: "AVALANCHE", dStr: 2, dHp: -1, dSpd: 1, dDef: -2, dVolAff: 0.05 },
  // 7 → FEE_BURN clans: attrition — str + spd, hp cost
  { passive: "FEE_BURN", dStr: 1, dHp: -1, dSpd: 1, dDef: -1, dVolAff: 0.00 },
  // 8 → SCALING clans: late bloomer — big hp, low speed/str
  { passive: "SCALING", dStr: -1, dHp: 3, dSpd: -1, dDef: 0, dVolAff: -0.05 },
  // 9 → SELF_AMEND clans: adaptable — balanced minor boosts everywhere
  { passive: "SELF_AMEND", dStr: 0, dHp: 1, dSpd: 1, dDef: 1, dVolAff: 0.00 },
];

/** djb2 hash of a string → uint32. Stable across runs. */
function hashString(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) {
    h = (((h << 5) + h) ^ s.charCodeAt(i)) >>> 0;
  }
  return h;
}

function clanLean(clan: string): ClanLean {
  return CLAN_LEANS[hashString(clan) % CLAN_LEANS.length];
}

// ─────────────────────────────────────────────────────────────────────────
// 4. Token jitter (tiny deterministic spread within a clan)
//    Maximum: +1 to exactly one stat. Clones of the same family+clan
//    become slightly distinct without any power difference that matters.
// ─────────────────────────────────────────────────────────────────────────

function tokenJitter(
  tokenId: number,
): { stat: "str" | "hp" | "spd" | "def" | "none"; delta: 1 } {
  // Knuth multiplicative hash, pick one of 5 buckets (4 stats + no-op)
  const h = Math.imul(tokenId, 2654435769) >>> 0;
  const bucket = h % 5;
  const stats = ["str", "hp", "spd", "def", "none"] as const;
  return { stat: stats[bucket], delta: 1 };
}

// ─────────────────────────────────────────────────────────────────────────
// 5. Special perks  (48 trait values → 24 perk mechanics)
//    Most Finis have no special. One special per team is enforced at
//    team-selection time (see validateTeamSpecials below).
//    Stat mods are small (2–4 points); the MECHANIC is what makes them
//    genuinely special. Battle engine reads the perk ID at runtime.
// ─────────────────────────────────────────────────────────────────────────

export type SpecialPerkDef = {
  id: SpecialPerkId;
  // Flat stat mods applied on top of the fully-scaled base block.
  dStr: number;
  dHp: number;
  dSpd: number;
  dDef: number;
};

export const SPECIAL_PERKS: Record<SpecialPerkId, SpecialPerkDef> = {
  DIAMOND_HANDS: {
    id: "DIAMOND_HANDS",
    dStr: 0, dHp: 0, dSpd: 0, dDef: 3,
  },
  WHALE_ECHO: {
    id: "WHALE_ECHO",
    dStr: 3, dHp: 0, dSpd: 0, dDef: 0,
  },
  FLASH_LOAN: {
    id: "FLASH_LOAN",
    dStr: 0, dHp: 0, dSpd: 2, dDef: 0,
  },
  RUGGED_PULL: {
    id: "RUGGED_PULL",
    dStr: 0, dHp: 0, dSpd: 0, dDef: 2,
  },
  MOON_SHOT: {
    id: "MOON_SHOT",
    dStr: 2, dHp: 0, dSpd: 0, dDef: 0,
  },
  GAS_SURGE: {
    id: "GAS_SURGE",
    dStr: 1, dHp: 0, dSpd: 0, dDef: 0,
  },
  BEAR_TRAP: {
    id: "BEAR_TRAP",
    dStr: 0, dHp: 0, dSpd: 0, dDef: 2,
  },
  PUMP_SIGNAL: {
    id: "PUMP_SIGNAL",
    dStr: 0, dHp: 2, dSpd: 0, dDef: 0,
  },
  YIELD_FARM: {
    id: "YIELD_FARM",
    dStr: 1, dHp: 0, dSpd: 0, dDef: 0,
  },
  LIQUIDITY_POOL: {
    id: "LIQUIDITY_POOL",
    dStr: 0, dHp: 2, dSpd: 0, dDef: 0,
  },
  FRONT_RUN: {
    id: "FRONT_RUN",
    dStr: 0, dHp: 0, dSpd: 3, dDef: 0,
  },
  COLD_WALLET: {
    id: "COLD_WALLET",
    dStr: 0, dHp: 0, dSpd: 0, dDef: 3,
  },
  HALVENING: {
    id: "HALVENING",
    dStr: 2, dHp: 0, dSpd: 0, dDef: 0,
  },
  DEFI_DRAIN: {
    id: "DEFI_DRAIN",
    dStr: 1, dHp: 0, dSpd: 0, dDef: 0,
  },
  STABLECOIN: {
    id: "STABLECOIN",
    dStr: 0, dHp: 1, dSpd: 0, dDef: 2,
  },
  BRIDGE_BONUS: {
    id: "BRIDGE_BONUS",
    dStr: 1, dHp: 0, dSpd: 1, dDef: 0,
  },
  VALIDATOR_NODE: {
    id: "VALIDATOR_NODE",
    dStr: 0, dHp: 0, dSpd: 0, dDef: 3,
  },
  SOFT_FORK: {
    id: "SOFT_FORK",
    dStr: 0, dHp: 2, dSpd: 0, dDef: 1,
  },
  NFT_ROYALTY: {
    id: "NFT_ROYALTY",
    dStr: 0, dHp: 3, dSpd: 0, dDef: 0,
  },
  BLOCK_REWARD: {
    id: "BLOCK_REWARD",
    dStr: 2, dHp: 0, dSpd: 0, dDef: 0,
  },
  GENESIS_MINT: {
    id: "GENESIS_MINT",
    dStr: 2, dHp: 2, dSpd: 2, dDef: 2,
  },
  PAPER_HANDS: {
    id: "PAPER_HANDS",
    dStr: 0, dHp: 0, dSpd: 0, dDef: -1,
  },
  LEVERAGE_TRADE: {
    id: "LEVERAGE_TRADE",
    dStr: 3, dHp: 0, dSpd: 0, dDef: -3,
  },
  WHALE_WALLET: {
    id: "WHALE_WALLET",
    dStr: 0, dHp: 5, dSpd: -1, dDef: 0,
  },
};

// Known special trait names → perk IDs.
// Any name not listed here is hash-assigned to one of the 24 IDs.
const KNOWN_SPECIAL_MAP: Record<string, SpecialPerkId> = {
  "Diamond Hands": "DIAMOND_HANDS",
  "Whale Echo": "WHALE_ECHO",
  "Flash Loan": "FLASH_LOAN",
  "Rugged Pull": "RUGGED_PULL",
  "Moon Shot": "MOON_SHOT",
  "Gas Surge": "GAS_SURGE",
  "Bear Trap": "BEAR_TRAP",
  "Pump Signal": "PUMP_SIGNAL",
  "Yield Farm": "YIELD_FARM",
  "Liquidity Pool": "LIQUIDITY_POOL",
  "Front Run": "FRONT_RUN",
  "Cold Wallet": "COLD_WALLET",
  "The Halvening": "HALVENING",
  "DeFi Drain": "DEFI_DRAIN",
  "Stablecoin": "STABLECOIN",
  "Bridge Bonus": "BRIDGE_BONUS",
  "Validator Node": "VALIDATOR_NODE",
  "Soft Fork": "SOFT_FORK",
  "NFT Royalty": "NFT_ROYALTY",
  "Block Reward": "BLOCK_REWARD",
  "Genesis Mint": "GENESIS_MINT",
  "Paper Hands": "PAPER_HANDS",
  "Leverage Trade": "LEVERAGE_TRADE",
  "Whale Wallet": "WHALE_WALLET",
};

const SPECIAL_PERK_IDS = Object.keys(SPECIAL_PERKS) as SpecialPerkId[];

function resolveSpecialPerk(name: string): SpecialPerkId {
  return KNOWN_SPECIAL_MAP[name] ?? SPECIAL_PERK_IDS[hashString(name) % SPECIAL_PERK_IDS.length];
}

// ─────────────────────────────────────────────────────────────────────────
// 6. Mythical perks  (only 3 exist in 10 k tokens — legendary mechanics)
// ─────────────────────────────────────────────────────────────────────────

export type MythicalPerkDef = {
  id: MythicalPerkId;
  dStr: number;
  dHp: number;
  dSpd: number;
  dDef: number;
};

export const MYTHICAL_PERKS: Record<MythicalPerkId, MythicalPerkDef> = {
  GENESIS_BLOCK: {
    id: "GENESIS_BLOCK",
    dStr: 0, dHp: 5, dSpd: 0, dDef: 2,
  },
  THE_MERGE: {
    id: "THE_MERGE",
    dStr: 3, dHp: 3, dSpd: 0, dDef: 0,
  },
  NAKAMOTO: {
    id: "NAKAMOTO",
    dStr: 2, dHp: 2, dSpd: 2, dDef: 2,
  },
};

const MYTHICAL_PERK_IDS = Object.keys(MYTHICAL_PERKS) as MythicalPerkId[];

// Known mythical names (fill in when real names are confirmed).
const KNOWN_MYTHICAL_MAP: Record<string, MythicalPerkId> = {
  "Genesis Block": "GENESIS_BLOCK",
  "The Merge": "THE_MERGE",
  "Nakamoto": "NAKAMOTO",
};

function resolveMythicalPerk(name: string): MythicalPerkId {
  return KNOWN_MYTHICAL_MAP[name] ?? MYTHICAL_PERK_IDS[hashString(name) % MYTHICAL_PERK_IDS.length];
}

// ─────────────────────────────────────────────────────────────────────────
// Main export: traitsToStats
// ─────────────────────────────────────────────────────────────────────────

export function traitsToStats(t: FiniTraits): BattleStatBlock {
  const base = FAMILY_BASE[t.family];
  const freqMult = FREQ_MULT[t.frequency];
  const lean = clanLean(t.clan);

  // Step 1+2: base × frequency (round to integers)
  let str = Math.round(base.str * freqMult);
  let hp  = Math.round(base.hp  * freqMult);
  let spd = Math.round(base.spd * freqMult);
  let def = Math.round(base.def * freqMult);
  let volAff = base.volAff + lean.dVolAff;

  // Step 3: clan lean (flat after scaling so the lean is an absolute bonus)
  str += lean.dStr;
  hp  += lean.dHp;
  spd += lean.dSpd;
  def += lean.dDef;

  // Step 4: token jitter (±0 or +1 to one stat)
  const jitter = tokenJitter(t.tokenId);
  if (jitter.stat === "str") str += jitter.delta;
  else if (jitter.stat === "hp")  hp  += jitter.delta;
  else if (jitter.stat === "spd") spd += jitter.delta;
  else if (jitter.stat === "def") def += jitter.delta;

  // Clan may override the family's default passive.
  const passive = lean.passive;

  // Step 5: special perk
  let specialPerk: SpecialPerkId | undefined;
  if (t.special) {
    specialPerk = resolveSpecialPerk(t.special);
    const perk = SPECIAL_PERKS[specialPerk];
    str += perk.dStr;
    hp  += perk.dHp;
    spd += perk.dSpd;
    def += perk.dDef;
  }

  // Step 6: mythical perk
  let mythicalPerk: MythicalPerkId | undefined;
  if (t.mythical) {
    mythicalPerk = resolveMythicalPerk(t.mythical);
    const perk = MYTHICAL_PERKS[mythicalPerk];
    str += perk.dStr;
    hp  += perk.dHp;
    spd += perk.dSpd;
    def += perk.dDef;
  }

  // Clamp stats to sane minimums so no perk can zero anything out.
  str  = Math.max(1, str);
  hp   = Math.max(4, hp);
  spd  = Math.max(1, spd);
  def  = Math.max(1, def);
  volAff = Math.max(0, Math.min(1, volAff));

  return {
    strength: str,
    maxHealth: hp,
    speed: spd,
    defense: def,
    volatilityAffinity: volAff,
    cuteness: base.cute,
    passiveAbility: passive,
    ...(specialPerk  && { specialPerk }),
    ...(mythicalPerk && { mythicalPerk }),
  };
}

// ─────────────────────────────────────────────────────────────────────────
// Family counter-triangle
//
// A single 10-step cycle. Each family beats the one behind it (−1 mod 10)
// and loses to the one ahead (+1 mod 10). Multiplier is applied to the
// ATTACKER's damage when they have the counter advantage.
//
// The order is COUNTER_CYCLE below.
// ─────────────────────────────────────────────────────────────────────────

const COUNTER_CYCLE: CoinFamily[] = [
  "BTC", "ETH", "LINK", "AVAX", "SOL", "DOGE", "BNB", "UNI", "MATIC", "XTZ",
];

/** ~0.1 advantage for the counter family, ~0.1 disadvantage for the countered. */
const COUNTER_ADV  = 1.10;
const COUNTER_DIS  = 0.90;
const COUNTER_NEUT = 1.00;

/**
 * Returns a damage multiplier for attacker vs defender.
 *   1.10 = attacker has counter advantage
 *   0.90 = attacker is at a disadvantage
 *   1.00 = neutral matchup
 *
 * Finis with the NAKAMOTO mythical perk always return 1.00 (never disadvantaged
 * and never advantaged — checked by the caller).
 */
export function familyMatchup(
  attacker: CoinFamily,
  defender: CoinFamily,
): number {
  if (attacker === defender) return COUNTER_NEUT;
  const atkIdx = COUNTER_CYCLE.indexOf(attacker);
  const defIdx = COUNTER_CYCLE.indexOf(defender);
  if (atkIdx === -1 || defIdx === -1) return COUNTER_NEUT;

  // Attacker beats the family one step behind it in the cycle.
  const beatTarget = (atkIdx - 1 + COUNTER_CYCLE.length) % COUNTER_CYCLE.length;
  if (defIdx === beatTarget) return COUNTER_ADV;

  // Attacker loses to the family one step ahead of it.
  const loseTarget = (atkIdx + 1) % COUNTER_CYCLE.length;
  if (defIdx === loseTarget) return COUNTER_DIS;

  return COUNTER_NEUT;
}

/**
 * Returns the BRIDGE_BONUS-adjusted counter multiplier.
 * If the attacker has BRIDGE_BONUS their advantage is ×1.2 not ×1.1.
 */
export function familyMatchupWithPerks(
  attacker: CoinFamily,
  attackerSpecialPerk: SpecialPerkId | undefined,
  defender: CoinFamily,
): number {
  const base = familyMatchup(attacker, defender);
  if (base === COUNTER_ADV && attackerSpecialPerk === "BRIDGE_BONUS") {
    return 1.20;
  }
  return base;
}

// ─────────────────────────────────────────────────────────────────────────
// Team validation helpers
// ─────────────────────────────────────────────────────────────────────────

/**
 * A team may contain AT MOST one Fini with a special or mythical perk.
 * This makes specials genuinely scarce and team-defining.
 */
export function countSpecialFinis(finis: { specialPerk?: SpecialPerkId; mythicalPerk?: MythicalPerkId }[]): number {
  return finis.filter(f => f.specialPerk !== undefined || f.mythicalPerk !== undefined).length;
}

export function validateTeamSpecials(finis: { specialPerk?: SpecialPerkId; mythicalPerk?: MythicalPerkId }[]): boolean {
  return countSpecialFinis(finis) <= 1;
}

// ─────────────────────────────────────────────────────────────────────────
// Utility re-exports for UI / other modules
// ─────────────────────────────────────────────────────────────────────────

export function getFamilyArchetype(family: CoinFamily): string {
  return FAMILY_BASE[family].archetype;
}

export function getFamilyDefaultPassive(family: CoinFamily): PassiveAbility {
  return FAMILY_BASE[family].passive;
}

/** Full public identity of a family — for the Explore page. */
export type FamilyInfo = {
  family: CoinFamily;
  archetype: string;
  baseStats: { strength: number; maxHealth: number; speed: number; defense: number };
  volatilityAffinity: number;
  cuteness: number;
  defaultPassive: PassiveAbility;
  /** Families this one beats (×1.10) and loses to (×0.90) when attacking. */
  beats: CoinFamily;
  losesTo: CoinFamily;
};

export function getFamilyInfo(family: CoinFamily): FamilyInfo {
  const b = FAMILY_BASE[family];
  const idx = COUNTER_CYCLE.indexOf(family);
  const beats = COUNTER_CYCLE[(idx - 1 + COUNTER_CYCLE.length) % COUNTER_CYCLE.length];
  const losesTo = COUNTER_CYCLE[(idx + 1) % COUNTER_CYCLE.length];
  return {
    family,
    archetype: b.archetype,
    baseStats: { strength: b.str, maxHealth: b.hp, speed: b.spd, defense: b.def },
    volatilityAffinity: b.volAff,
    cuteness: b.cute,
    defaultPassive: b.passive,
    beats,
    losesTo,
  };
}

/** What a clan name does in the system: its passive bucket + stat lean. */
export type ClanProfile = {
  clan: string;
  passive: PassiveAbility;
  statLean: { strength: number; maxHealth: number; speed: number; defense: number; volatilityAffinity: number };
};

export function getClanProfile(clan: string): ClanProfile {
  const lean = clanLean(clan);
  return {
    clan,
    passive: lean.passive,
    statLean: {
      strength: lean.dStr,
      maxHealth: lean.dHp,
      speed: lean.dSpd,
      defense: lean.dDef,
      volatilityAffinity: lean.dVolAff,
    },
  };
}
