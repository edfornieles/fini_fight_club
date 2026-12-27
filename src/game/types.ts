/** Core types shared by the games: family ids, a Fini, and the traits it is built from. */

/** Internal family ids. They are stored in saved games, the database and the
 *  artwork data; players only ever see the names in lib/familyTheme.ts. */
export type CoinFamily =
  | "BTC"
  | "ETH"
  | "SOL"
  | "DOGE"
  | "LINK"
  | "UNI"
  | "AVAX"
  | "BNB"
  | "MATIC"
  | "XTZ";

export const ALL_COIN_FAMILIES: CoinFamily[] = [
  "BTC",
  "ETH",
  "SOL",
  "DOGE",
  "LINK",
  "UNI",
  "AVAX",
  "BNB",
  "MATIC",
  "XTZ",
];

export type PassiveAbility =
  | "DIAMOND_BODY"
  | "COMPOUND"
  | "HIGH_THROUGHPUT"
  | "MEME_SPIKE"
  | "ORACLE"
  | "SWAP"
  | "AVALANCHE"
  | "FEE_BURN"
  | "SCALING"
  | "SELF_AMEND";

export type AnimationState =
  | "idle"
  | "enter"
  | "attack"
  | "hit"
  | "passive"
  | "faint"
  | "celebrate"
  | "deathModeClaim";

export type Fini = {
  id: string;
  tokenId?: string;
  ownerAddress?: string;

  name: string;
  family: CoinFamily;

  modelUrl?: string;
  animationSet?: string;

  level: number;
  xp: number;

  strength: number;
  maxHealth: number;
  currentHealth: number;
  speed: number;
  defense: number;

  volatilityAffinity: number;
  cuteness: number;

  passiveAbility: PassiveAbility;

  /** Raw special trait name. */
  special?: string;
  /** Raw mythical trait name. */
  mythical?: string;
  /** Resolved perk ID from the special trait. Used by battle engine. */
  specialPerk?: SpecialPerkId;
  /** Resolved perk ID from the mythical trait. Used by battle engine. */
  mythicalPerk?: MythicalPerkId;

  fainted?: boolean;
};

// ─────────────────────────────────────────────────────────────────────────
// Traits → battle stats (shared contract with the attributes stream)
//
// The ownership/data stream produces `FiniTraits` (normalized from the
// Finiliar metadata API). The attributes stream consumes them in
// `traitsToStats()` and returns a `BattleStatBlock`. These two types are the
// seam between the two workstreams — keep them stable.
// ─────────────────────────────────────────────────────────────────────────

/** Rarity tier. Hourly = most common … Monthly = rarest. */
export type FiniFrequency =
  | "Hourly"
  | "Daily"
  | "Twice-Daily"
  | "Weekly"
  | "Monthly";

/** Normalized, already-mapped traits for a single owned Fini. */
export type FiniTraits = {
  tokenId: number;
  /** Already mapped to a ticker: "Ethereum" → "ETH", "Tezos" → "XTZ", etc. */
  family: CoinFamily;
  /** Rarity tier → stat budget. */
  frequency: FiniFrequency;
  /** One of ~146 clan values. */
  clan: string;
  /** ~48 possible rare perks; most Finis have none. */
  special?: string;
  /** 3 possible very-rare perks. */
  mythical?: string;
};

// ─────────────────────────────────────────────────────────────────────────
// Special & Mythical perk IDs
// Full perk definitions (stat mods + mechanic descriptions) live in
// src/game/attributes.ts. These IDs are the stable handle used by the
// battle engine to look up runtime behaviour.
// ─────────────────────────────────────────────────────────────────────────

export type SpecialPerkId =
  | "DIAMOND_HANDS"
  | "WHALE_ECHO"
  | "FLASH_LOAN"
  | "RUGGED_PULL"
  | "MOON_SHOT"
  | "GAS_SURGE"
  | "BEAR_TRAP"
  | "PUMP_SIGNAL"
  | "YIELD_FARM"
  | "LIQUIDITY_POOL"
  | "FRONT_RUN"
  | "COLD_WALLET"
  | "HALVENING"
  | "DEFI_DRAIN"
  | "STABLECOIN"
  | "BRIDGE_BONUS"
  | "VALIDATOR_NODE"
  | "SOFT_FORK"
  | "NFT_ROYALTY"
  | "BLOCK_REWARD"
  | "GENESIS_MINT"
  | "PAPER_HANDS"
  | "LEVERAGE_TRADE"
  | "WHALE_WALLET";

export type MythicalPerkId =
  | "GENESIS_BLOCK"
  | "THE_MERGE"
  | "NAKAMOTO";

/** Level-1 base battle stats derived purely from traits. Deterministic. */
export type BattleStatBlock = {
  strength: number;
  maxHealth: number;
  speed: number;
  defense: number;
  /** 0..1 */
  volatilityAffinity: number;
  /** 0..1, flavour / tiebreak */
  cuteness: number;
  passiveAbility: PassiveAbility;
  /** Resolved special perk, if any. */
  specialPerk?: SpecialPerkId;
  /** Resolved mythical perk, if any. */
  mythicalPerk?: MythicalPerkId;
};
