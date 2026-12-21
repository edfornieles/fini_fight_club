/**
 * Decouples the run engine (gameStore) from the networked CUTE$ wallet
 * (coinStore). gameStore needs to debit a run buy-in and bank survivors, but it
 * must NOT statically import coinStore — that would drag the Supabase client
 * (and its realtime WebSocket) into pure game-logic modules and their tests.
 *
 * coinStore registers the real ops at startup; before registration (or in unit
 * tests) the no-op defaults make every run a free practice run.
 */

type CoinOps = {
  spend: (n: number) => void;
  earn: (n: number) => void;
  balance: () => number;
};

let ops: CoinOps | null = null;

export function registerCoinOps(o: CoinOps): void {
  ops = o;
}

export function coinSpend(n: number): void {
  ops?.spend(n);
}

export function coinEarn(n: number): void {
  ops?.earn(n);
}

/** Current wallet balance, or 0 when no wallet is wired (→ free practice run). */
export function coinBalance(): number {
  return ops?.balance() ?? 0;
}
