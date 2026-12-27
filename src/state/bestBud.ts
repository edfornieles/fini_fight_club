/** Your favourite: any one Finiboo you own, the same on the website and in every app.
 *  Change it whenever you like. It can rest in the binder, but while it's your favourite
 *  it can't be released, traded or put up in a duel. */
import { create } from "zustand";
import { supabase, isOnline } from "../lib/supabase";

const key = (accountId: string) => `fini.account.${accountId}.bestBud`;
/** Chosen here but not yet on the account. Until it is, this device's choice wins. */
const unsavedKey = (accountId: string) => key(accountId) + ".unsaved";
export function unsavedBestBud(accountId: string): number | null {
  try { return Number(localStorage.getItem(unsavedKey(accountId))) || null; } catch { return null; }
}
export async function saveBestBud(accountId: string, tokenId: number) {
  const { error } = await supabase.auth.updateUser({ data: { bestBud: tokenId } });
  if (error) console.warn("[bestBud] not saved to the account yet:", error.message);
  else if (unsavedBestBud(accountId) === tokenId) {
    try { localStorage.removeItem(unsavedKey(accountId)); } catch { /* ignore */ }
  }
}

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
    const online = accountId !== "guest" && isOnline;
    try {
      localStorage.setItem(key(accountId), String(tokenId));
      if (online) localStorage.setItem(unsavedKey(accountId), String(tokenId));
    } catch {
      /* storage full or blocked: still keep it for this visit */
    }
    set({ accountId, bestBud: tokenId });
    // Signed-in players: keep it on the account too, so every device and app agrees.
    if (online) void saveBestBud(accountId, tokenId).catch(() => { /* offline: worldSync tries again */ });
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
    localStorage.removeItem(unsavedKey(accountId));
  } catch {
    /* ignore */
  }
  useBestBud.setState({ accountId, bestBud: null });
}

/** True if this Fini is the account's best bud (and so can't be lost). */
export function isBestBud(accountId: string | null, tokenId: number): boolean {
  return readBud(accountId) === tokenId;
}
