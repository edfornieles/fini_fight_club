/**
 * Tuning knobs for the run-based meta-loop. Keep these all in one
 * place so balance can be iterated without combing the codebase.
 */

export const STARTING_LIVES = 3;

/**
 * The in-run currency IS CUTE$ (SAP model, Phase 2). All run economy values are
 * denominated in CUTE$ at ~10× the old "gold" scale — the RATIOS are unchanged,
 * so the drafting balance is identical; only the denomination matches the
 * player's CUTE$ wallet.
 *
 * RUN_BUY_IN: everyone enters a stakes run with the SAME budget (equal start).
 * It's debited from the wallet at run start; surviving budget banks back at the
 * end. Players who can't cover it fall back to a free practice run with
 * STARTING_GOLD and no payout.
 */
export const RUN_BUY_IN = 100;
export const STARTING_GOLD = 100;

export const SHOP_UNIT_SLOTS = 3;
export const SHOP_ITEM_SLOTS = 1;

export const ROLL_COST = 10;
export const UNIT_COST = 30;
export const SELL_REFUND = 10;

export const ENCOUNTERS_PER_STAGE = 3;
export const FINAL_STAGE = 3;

export const GOLD_REWARD_PER_FIGHT_WIN = 40;
export const GOLD_REWARD_PER_BOSS_WIN = 80;
export const TROPHIES_PER_BOSS_WIN = 1;

export const POST_STAGE_GOLD_REFRESH = 40; // CUTE$ granted at start of each stage

// ─────────────── Ranked / PvP ───────────────
/** CUTE$ pool the player drafts with before each ranked match. */
export const RANKED_DRAFT_GOLD = 140;

/** Item shop prices are authored at the old gold scale; this lifts them to CUTE$. */
export const ITEM_COST_SCALE = 10;
