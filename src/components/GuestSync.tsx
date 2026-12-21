import { useEffect } from "react";
import { useCoinStore } from "../state/coinStore";
import { useUIStore } from "../state/uiStore";
import { getGuestId } from "../lib/guestSession";

/**
 * The no-wallet front door (SAP funnel, Phase 1). If a visitor arrives with no
 * connected/impersonated wallet, we establish a device-local guest identity so
 * they immediately have a CUTE$ account, can claim the welcome grant, and play.
 *
 * Mount once near the top of the tree, AFTER <WalletSync /> so a returning
 * wallet/impersonation owns the identity and we don't clobber it.
 */
export function GuestSync() {
  useEffect(() => {
    // A wallet (real or dev-impersonated) already owns the identity — stand down.
    if (useUIStore.getState().walletAddress) return;
    if (useCoinStore.getState().activeWallet) return;

    const g = getGuestId();
    // Seed at 0 — the one-time welcome grant becomes the opening balance, so
    // every fresh player starts on exactly the same footing.
    useCoinStore.getState().useWallet(g, 0);
    import("../state/myEntriesStore").then(({ useMyEntries }) => useMyEntries.getState().useWallet(g));
    import("../state/strategiesStore").then(({ useStrategies }) => useStrategies.getState().useWallet(g));
  }, []);

  return null;
}
