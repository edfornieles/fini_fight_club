/**
 * Family roles + type effectiveness — the strategic layer.
 *
 * Each Fini family belongs to one of three archetypes (Tank / Striker / Healer).
 * Roles form a triangle:
 *
 *           Tank
 *          ↗   ↘
 *      Healer ← Striker
 *
 * Tank > Striker > Healer > Tank
 *
 * When the attacker's role is strong vs the defender's role, damage is +30%.
 * Weak: -30%. Same archetype: normal damage.
 *
 * Items also map to a role — equipping a role-matched item on a same-role Fini
 * grants a +50% synergy bonus on top of the base stat bonus. So a Diamond Shell
 * (+10 DEF, Tank item) on a BTC Fini becomes +15 DEF.
 */

export type FamilyRole = "tank" | "striker" | "healer";

export const FAMILY_ROLE: Record<string, FamilyRole> = {
  // 🛡️ Tanks — high HP/DEF, slow. Built to absorb hits.
  BTC:   "tank",
  BNB:   "tank",
  LINK:  "tank",

  // ⚔️ Strikers — high ATK/SPD, fragile. Burst damage dealers.
  SOL:   "striker",
  DOGE:  "striker",
  UNI:   "striker",
  AVAX:  "striker",
  ETH:   "striker",

  // 💚 Healers — balanced stats with sustain. Outlast their opponents.
  XTZ:   "healer",
  MATIC: "healer",
};

export const ROLE_META: Record<FamilyRole, { name: string; icon: string; color: string; bgTint: string; description: string }> = {
  tank:    { name: "Tank",    icon: "🛡️", color: "#3b82f6", bgTint: "#dbeafe",  description: "Absorbs damage. Strong vs Strikers, weak vs Healers." },
  striker: { name: "Striker", icon: "⚔️", color: "#ef4444", bgTint: "#fee2e2",  description: "Bursts damage. Strong vs Healers, weak vs Tanks." },
  healer:  { name: "Healer",  icon: "💚", color: "#22c55e", bgTint: "#dcfce7",  description: "Outlasts. Strong vs Tanks, weak vs Strikers." },
};

/**
 * Damage multiplier when an attacker of role A hits a defender of role B.
 * Returns 1.3 / 1.0 / 0.7 — never zero (so unfavoured matchups still chip away).
 */
export function roleDamageMultiplier(attackerRole: FamilyRole, defenderRole: FamilyRole): number {
  if (attackerRole === defenderRole) return 1.0;
  const strongVs: Record<FamilyRole, FamilyRole> = {
    tank: "striker",
    striker: "healer",
    healer: "tank",
  };
  if (strongVs[attackerRole] === defenderRole) return 1.3;
  return 0.7;
}

// ── Role by CLAN ─────────────────────────────────────────────────────────────
// A Fini's role comes from its CLAN, not its family — so every crypto family
// has a spread of tanks, strikers and healers across its clans. Roughly evenly
// distributed across the 13 game clans; any clan we don't list (real-metadata
// clans) gets a stable role from a hash, so distribution stays even.
export const CLAN_ROLE: Record<string, FamilyRole> = {
  "Inner Seers": "healer", // Give Skylings a support clan.
  // 🛡️ Tanks — sturdy, defensive clans
  "Soldiers": "tank", "Arms of the State": "tank", "Miners": "tank", "Royals": "tank",
  // ⚔️ Strikers — aggressive, fast clans
  "Cavemen Cuties": "striker", "Cooks": "striker", "Hourly": "striker", "Twice Daily": "striker",
  // 💚 Healers — support, sustain clans
  "Mystics": "healer", "Artists": "healer", "Townspeople": "healer", "Farmers": "healer", "Scribes": "healer",
};
const ROLES: FamilyRole[] = ["tank", "striker", "healer"];
function hashRole(clan: string): FamilyRole {
  let h = 0;
  for (let i = 0; i < clan.length; i++) h = (h * 31 + clan.charCodeAt(i)) >>> 0;
  return ROLES[h % 3];
}
/** The role for a clan — explicit where known, else a stable hash. */
export function roleForClan(clan: string | undefined | null): FamilyRole {
  if (!clan) return "striker";
  return CLAN_ROLE[clan] ?? hashRole(clan);
}

// ── Family advantage cycle ───────────────────────────────────────────────────
// A SMALL (±8%) rock-paper-scissors on top of the role triangle: each family has
// a slight edge over the next few in the cycle and a slight disadvantage to the
// ones before it. E.g. SOL edges ETH, ETH edges DOGE, etc.
const FAMILY_CYCLE = ["SOL", "ETH", "DOGE", "BTC", "BNB", "LINK", "AVAX", "UNI", "MATIC", "XTZ"];
const FAMILY_EDGE = 0.08;
export function familyCycleMultiplier(attackerFamily: string, defenderFamily: string): number {
  const ai = FAMILY_CYCLE.indexOf(attackerFamily);
  const di = FAMILY_CYCLE.indexOf(defenderFamily);
  if (ai < 0 || di < 0 || ai === di) return 1;
  const n = FAMILY_CYCLE.length;
  const fwd = (di - ai + n) % n;         // 1..n-1
  const half = Math.floor(n / 2);        // 5
  if (fwd >= 1 && fwd < half) return 1 + FAMILY_EDGE;   // attacker edges the next few
  if (fwd > half) return 1 - FAMILY_EDGE;                // beaten by the ones before
  return 1;                                              // exact opposite → neutral
}

/**
 * Full combat matchup multiplier: the clan-role triangle (±30%, the main lever)
 * times the small family advantage cycle (±8%). Takes the attacker/defender
 * Finis (needs both clan and family).
 */
export function matchupMultiplier(
  attacker: { family: string; clan?: string },
  defender: { family: string; clan?: string },
): number {
  const roleMult = roleDamageMultiplier(roleForClan(attacker.clan), roleForClan(defender.clan));
  return roleMult * familyCycleMultiplier(attacker.family, defender.family);
}

/** Map each item name (canonical) to its synergy role, or null for neutral. */
export const ITEM_SYNERGY: Record<string, FamilyRole | null> = {
  // Tank items — defensive boosts pair with tanks
  "Acorn":           "tank",
  "Leaf Vest":       "tank",
  "Diamond Shell":   "tank",
  "Ancient Helm":    "tank",
  "Dragon Scale":    "tank",

  // Striker items — offensive + speed boosts pair with strikers
  "Pebble":          "striker",
  "Twig Stick":      "striker",
  "Sneakers":        "striker",
  "Volatility Spike":"striker",
  "Speed Boots":     "striker",
  "Lightning Sigil": "striker",

  // Healer items — HP-heavy items pair with healers
  "Spring Water":    "healer",
  "Berry Juice":     "healer",
  "Oracle Tonic":    "healer",
  "Honey Pot":       "healer",
  "Phoenix Feather": "healer",

  // Neutral — combo/utility items, no role lock
  "Quick Cloak":     null,
  "Battle Scar":     null,
  "Meme Charm":      null,
  "Cookie Pendant":  null,
  "Crystal Lens":    null,
  "Rune Stone":      null,
  "Aurora Mantle":   null,
  "Eternal Idol":    null,
};

/** Synergy multiplier applied to an item's stat bonus when equipped on the
 *  matching role. 1.5× — meaningful but not OP. */
export const SYNERGY_BONUS_MULTIPLIER = 1.5;

/** Does this item synergize with a Fini of the given CLAN (role-matched)? */
export function hasSynergy(itemName: string, clan: string): boolean {
  const itemRole = ITEM_SYNERGY[itemName];
  if (!itemRole) return false;
  return roleForClan(clan) === itemRole;
}
