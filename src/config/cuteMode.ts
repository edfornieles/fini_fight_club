/**
 * Cute mode — the crypto-free variant of the battler.
 *
 * When on, every crypto surface is hidden or relabelled: no price feeds, no
 * markets, no Crypto Arena, no wallet/on-chain claim, and the coin "families"
 * are shown as cute themes (see familyTheme.ts). The game loop (Fight Club +
 * a soft shop/currency economy) is untouched — CUTE$ is just in-game points.
 *
 * This branch ships with cute mode ON by default. Set VITE_CUTE_MODE=0 to run
 * the original crypto build from the same codebase.
 */
export const CUTE_MODE: boolean =
  (import.meta.env.VITE_CUTE_MODE ?? "1") !== "0";
