/**
 * Cozy Dojo — pure types for the zero-churn, Pokémon-meets-SAP 3v3 tournament.
 */
import type { FamilyRole } from "../familyRoles";
import type { Fini } from "../run/roster";
import type { TeamUpId } from "./teamups";

export type MoveId = "shell_up" | "cheer" | "tea_time" | "first_bounce" | "tag_back" | "counter_pop";

export interface MoveDef {
  id: MoveId;
  name: string;
  summary: string;
}

export type SnackId = "berry" | "chili" | "honey" | "acorn" | "chamomile" | "lucky_charm" | "fizzy_pop";

export interface SnackDef {
  id: SnackId;
  name: string;
  summary: string;
  /**
   * A Fini eats this by itself: as it steps in, after it is first hurt, or once it is down to
   * half health. The extra health and attack last for that battle.
   */
  eat?: { when: "enter" | "hurt" | "low"; hp?: number; atk?: number; /** Fills the Mega bar. */ mega?: true };
}

export type SouvenirId = "tv" | "cushion" | "mushroom" | "flower" | "cup" | "rug";

export interface SouvenirDef {
  id: SouvenirId;
  label: string;
  emoji: string;
}

export interface DojoUnit {
  tokenId: number;
  name: string;
  family: Fini["family"];
  clan: string;
  role: FamilyRole;
  atk: number;
  hp: number;
  maxHp?: number;
  move: MoveId;
  /** Star tier for this move (1..3); duplicates level it up instead of dead-drawing. */
  moveLv?: 1 | 2 | 3;
  held: SnackId | null;
  /** What it holds is its favourite, and it gained FAVE_HP for it. Taking the snack back takes that back too. */
  treated?: boolean;
  /** How full the Mega bar is, 0 to MEGA_FULL. Attacks fill it, bad blows knock some off. */
  sparks: number;
  /** What each attack adds to the Mega bar, if not the usual. */
  fill?: number;
  /** The held item was triggered this battle and will be consumed after it ends. */
  spent?: boolean;
  /** Rarity special, once per battle: Rare 🫧 Bubble Guard, Ultra 🌈 Rainbow Burst, Mythic 👑 Crown Cheer. A few new specials have their own: Marxiboo's Fair Shares, Aliboo's Light Paws (take), Jenboo's Best Chip (give). */
  special?: "bubble" | "rainbow" | "crown" | "share" | "take" | "give";
  /** A boss's one rule of its own. See bosses.ts. */
  rule?: BossRule;
  /** Starts the next battle with a full Mega bar. */
  charged?: boolean;
  /** Met on the way and here only until the cup ends. One of your three rests meanwhile. */
  guest?: boolean;
}

/** Drinks back health every round; begins with a full Mega bar; grows stronger with each knockout. */
export type BossRule = "regrow" | "wave" | "charge";

/** What turns up between battles. You take one of three. */
export type Surprise =
  | { kind: "snack"; snack: SnackId }
  | { kind: "mega" }
  | { kind: "star" }
  | { kind: "picnic" }
  | { kind: "friend"; unit: DojoUnit };

/** A held item or move doing something, so the screen can point at it. */
export interface ItemUse {
  tokenId?: number;
  side: "you" | "them";
  name: string;
  item: SnackId | MoveId | "rule";
  text: string;
  worked: boolean;
  /** Which of the beat's hits set it off. */
  hit?: number;
}

export interface DojoHit {
  attackerId?: number;
  targetId?: number;
  attacker: string;
  target: string;
  /** Names can repeat across teams, so say which side was hit. */
  targetSide: "you" | "them";
  damage: number;
  multiplier: number;
  mega?: boolean;
  /** Only regular exchanges spend or earn a star. */
  sparksAfter?: number;
  /** The Mega bar of whoever was hit, just after. */
  targetSparks?: number;
  /** The blow was bad enough to knock their Mega bar back. */
  slipped?: boolean;
  /** Your one big move went into this blow. */
  big?: BigMove["kind"];
  note: string;
}

/** Yours to make once in a battle: stop the next blow, or put everything into the next attack. */
export interface BigMove {
  kind: "block" | "strike";
  /** The frame on screen when it was made. It counts the next time blows are traded. */
  after: number;
}

export interface DojoFrame {
  you: DojoUnit[];
  them: DojoUnit[];
  hits: DojoHit[];
  notes: string[];
  uses?: ItemUse[];
  /** Two neighbours doing something together. It has the beat to itself. */
  teamUp?: { side: "you" | "them"; id: TeamUpId; front: number; back: number };
  /** A power only this Finiboo has, with the beat to itself. */
  own?: { side: "you" | "them"; tokenId: number; name: string; does: string; power: "share" | "take" | "give" };
  /** Finis that have just stepped in and are using their entrance move. */
  entrants?: { tokenId?: number; side: "you" | "them"; name: string }[];
}

export interface CoachGrade {
  letter: "S" | "A" | "B" | "C";
  notes: string[];
}

export interface DojoBattleResult {
  frames: DojoFrame[];
  outcome: "you" | "them" | "draw";
  mvpIndex: number;
  mvpName: string;
  summary: string;
  grade?: CoachGrade;
}

export interface DojoRun {
  tier?: import("./ladder").Tier;
  ghostRounds?: { stage: number; attempt: number; team: DojoUnit[] }[];
  matched?: "player" | "generated" | "boss";
  /** Everyone already fought in this cup. */
  met?: number[];
  entered?: boolean;
  /** The share of its Stars this cup pays, set by its first battle (game/fullPay.ts). */
  share?: number;
  /** Stars its battles have paid so far. */
  earned?: number;
  seed: number;
  round: number; // Attempts, including draws and losses
  hearts: number; // 3, 2 or 1 depending on Cup
  wins: number; // 3 wins = Cup!
  /** Snacks packed before the cup and not handed out yet. */
  bag: SnackId[];
  /** Still packing: how many snacks fit in the bag. Gone once the cup begins. */
  packing?: number;
  /** Three surprises to choose from before the next battle. Gone once one is taken. */
  offer?: Surprise[];
  /** Kinds already offered in this cup, so new ones come first. */
  seen?: Surprise["kind"][];
  /** Whoever is resting while a new friend stands in. */
  resting?: DojoUnit;
  phase: "camp" | "battle" | "won" | "lost";
  team: DojoUnit[]; // always your exact 3 Finis
  rival: DojoUnit[]; // async ghost snapshot (same round strength)
  rivalLabel: string;
  battle?: DojoBattleResult;
  /** The seed the last battle began from, so it can be tried again just as it was. */
  before?: number;
  /** Your one big move, once you have made it in this battle. */
  big?: BigMove;
  rewardSouvenir?: SouvenirDef;
}

export interface DojoCareer {
  matchesWon: number;
  matchesLost: number;
  cupsWon: number;
  souvenirs: SouvenirId[];
  xpByToken: Record<string, number>;
  /** Times each Fini did the most damage on your team in a battle. */
  starsByToken: Record<string, number>;
}
