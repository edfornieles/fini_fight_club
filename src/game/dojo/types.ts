/**
 * Cozy Dojo — pure types for the zero-churn, Pokémon-meets-SAP 3v3 tournament.
 */
import type { FamilyRole } from "../familyRoles";
import type { Fini } from "../run/roster";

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
  eat?: { when: "enter" | "hurt" | "low"; hp?: number; atk?: number };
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
  /** Turns lasted since stepping in or since the last Mega. At MEGA_AT the next attack is a Mega. */
  sparks: number;
  /** The held item was triggered this battle and will be consumed after it ends. */
  spent?: boolean;
  /** Rarity special, once per battle: Rare 🫧 Bubble Guard, Ultra 🌈 Rainbow Burst, Mythic 👑 Crown Cheer. */
  special?: "bubble" | "rainbow" | "crown";
}

/** A held item or move doing something, so the screen can point at it. */
export interface ItemUse {
  tokenId?: number;
  side: "you" | "them";
  name: string;
  item: SnackId | MoveId;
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
  note: string;
}

export interface DojoFrame {
  you: DojoUnit[];
  them: DojoUnit[];
  hits: DojoHit[];
  notes: string[];
  uses?: ItemUse[];
  /** Finis that have just stepped in and are using their entrance move. */
  talents?: { side: "you" | "them"; source: number; target: number; text: string }[];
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
  entered?: boolean;
  seed: number;
  /** Which journey this cup takes: every battle is in another place. Older runs have none. */
  tour?: number;
  round: number; // Attempts, including draws and losses
  hearts: number; // 3, 2 or 1 depending on Cup
  wins: number; // 3 wins = Cup!
  /** Snacks packed before the cup and not handed out yet. */
  bag: SnackId[];
  /** Still packing: how many snacks fit in the bag. Gone once the cup begins. */
  packing?: number;
  phase: "camp" | "battle" | "won" | "lost";
  team: DojoUnit[]; // always your exact 3 Finis
  rival: DojoUnit[]; // async ghost snapshot (same round strength)
  rivalLabel: string;
  battle?: DojoBattleResult;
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
