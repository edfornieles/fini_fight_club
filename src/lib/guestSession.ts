/**
 * Guest sessions — the no-wallet front door (SAP funnel, Phase 1).
 *
 * A brand-new visitor with no wallet still needs a stable account id so the
 * CUTE$ ledger can hold their balance, they can claim the welcome grant, and
 * their progress survives reloads. We mint a device-local guest id and treat
 * it exactly like a wallet address everywhere downstream (coinStore et al.).
 *
 * When the player later connects a real wallet we keep the guest id around so
 * a future "link & merge" step (Phase 4) can fold guest progress into the
 * authenticated account.
 */

const GUEST_KEY = "fini_guest_id_v1";

/** A guest id is recognisable (and namespaced away from 0x… wallets). */
export function isGuestId(id: string | null | undefined): boolean {
  return !!id && id.startsWith("guest-");
}

/** Stable per-device guest id, created on first call and persisted. */
export function getGuestId(): string {
  if (typeof window === "undefined") return "guest-ssr";
  let id = localStorage.getItem(GUEST_KEY);
  if (!id) {
    id = "guest-" + randomId();
    localStorage.setItem(GUEST_KEY, id);
  }
  return id;
}

/** Has a guest id ever been minted on this device? */
export function hasGuestId(): boolean {
  if (typeof window === "undefined") return false;
  return !!localStorage.getItem(GUEST_KEY);
}

function randomId(): string {
  // Prefer crypto for collision-resistance; fall back to time+rand.
  try {
    const buf = new Uint8Array(8);
    crypto.getRandomValues(buf);
    return Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return Date.now().toString(36) + Math.floor(Math.random() * 1e9).toString(36);
  }
}
