/** Your "true" Fini: the one best bud chosen from your starter three.
 *  It's the face of your account (site now, app widget later) and is
 *  protected: it can't be benched, released, traded or put up in a duel. */
import { create } from "zustand";
import { supabase, isOnline } from "../lib/supabase";

const key = (accountId: string) => `fini.account.${accountId}.bestBud`;

function readBud(accountId: string | null): number | null {
  if (!accountId) return null;
  try {
    const v = Number(localStorage.getItem(key(accountId)));
    return Number.isInteger(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

type BestBudState = {
  accountId: string | null;
  bestBud: number | null;
  load: (accountId: string | null) => void;
  choose: (accountId: string, tokenId: number) => void;
};

export const useBestBud = create<BestBudState>((set) => ({
  accountId: null,
  bestBud: null,
  load(accountId) {
    set({ accountId, bestBud: readBud(accountId) });
  },
  choose(accountId, tokenId) {
    // Signed-in players: keep it on the account too, so every device (and the app widget) agrees.
    if (accountId !== "guest" && isOnline)
      void supabase.auth.updateUser({ data: { bestBud: tokenId } }).then(({ error }) => {
        if (error) console.warn("[bestBud] not saved to the account yet:", error.message);
      });
    try {
      localStorage.setItem(key(accountId), String(tokenId));
    } catch {
      /* storage full or blocked: still keep it for this visit */
    }
    set({ accountId, bestBud: tokenId });
  },
}));

/** Restore from the account on sign-in, without saving it back. */
export function restoreBestBud(accountId: string, tokenId: unknown) {
  if (typeof tokenId !== "number" || !Number.isInteger(tokenId)) return;
  try {
    localStorage.setItem(key(accountId), String(tokenId));
  } catch {
    /* ignore */
  }
  useBestBud.setState({ accountId, bestBud: tokenId });
}

/** Forget it (used by the dev-only "Start over"). */
export function clearBestBud(accountId: string) {
  try {
    localStorage.removeItem(key(accountId));
  } catch {
    /* ignore */
  }
  useBestBud.setState({ accountId, bestBud: null });
}

/** True if this Fini is the account's best bud (and so can't be lost). */
export function isBestBud(accountId: string | null, tokenId: number): boolean {
  return readBud(accountId) === tokenId;
}
