import { useEffect, useState } from "react";
import { useCoinStore, COIN_LABEL, fmtCoin } from "../state/coinStore";
import { isGuestId } from "../lib/guestSession";

/**
 * The celebratory "equal start" moment (SAP funnel, Phase 1). The first time a
 * guest lands with an unclaimed welcome grant, we offer a one-click claim that
 * seeds their CUTE$ balance. Holders use the dedicated /claim flow instead, so
 * this is gated to guest accounts to avoid stepping on the SIWE server grant.
 */
export function WelcomeClaimModal() {
  const activeWallet = useCoinStore((s) => s.activeWallet);
  const welcomeClaimed = useCoinStore((s) => (activeWallet ? s.welcomeClaimedByWallet[activeWallet] : true));
  const claimWelcome = useCoinStore((s) => s.claimWelcome);

  const [granted, setGranted] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  // Reset the celebration whenever the active guest account changes.
  useEffect(() => {
    setGranted(null);
    setDismissed(false);
  }, [activeWallet]);

  const eligible = isGuestId(activeWallet) && !welcomeClaimed;
  if (dismissed || (!eligible && granted == null)) return null;

  async function handleClaim() {
    setBusy(true);
    try {
      const amt = await claimWelcome();
      setGranted(amt);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={overlay} onClick={() => granted != null && setDismissed(true)}>
      <div style={card} onClick={(e) => e.stopPropagation()}>
        {granted == null ? (
          <>
            <div style={{ fontSize: 56, marginBottom: 8 }}>🎁</div>
            <h2 style={h2}>Welcome to Finiliar!</h2>
            <p style={sub}>
              Everyone starts on the same footing. Claim your{" "}
              <strong style={{ color: "#f472b6" }}>500 {COIN_LABEL}</strong> and start
              drafting your team — buy the right Finis and items to keep your run alive.
            </p>
            <button onClick={handleClaim} disabled={busy} style={btn}>
              {busy ? "Claiming…" : `Claim 500 ${COIN_LABEL}`}
            </button>
            <div style={fine}>
              {COIN_LABEL} is in-game play currency with no cash value. No wallet needed.
            </div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 56, marginBottom: 8 }}>🎉</div>
            <h2 style={h2}>You're in!</h2>
            <p style={sub}>
              <strong style={{ color: "#f472b6" }}>
                +{fmtCoin(granted || 500)} {COIN_LABEL}
              </strong>{" "}
              added to your balance. Time to build a team.
            </p>
            <button onClick={() => setDismissed(true)} style={btn}>
              Let's go →
            </button>
          </>
        )}
      </div>
    </div>
  );
}

const overlay: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(20,12,30,0.55)",
  backdropFilter: "blur(4px)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 9000,
  fontFamily: "'Nunito', system-ui, sans-serif",
  padding: 20,
};
const card: React.CSSProperties = {
  background: "#fff",
  borderRadius: 28,
  border: "1.5px solid #f0f0f0",
  boxShadow: "0 24px 70px rgba(0,0,0,0.3)",
  padding: "36px 32px",
  maxWidth: 420,
  width: "100%",
  textAlign: "center",
};
const h2: React.CSSProperties = { fontSize: 26, fontWeight: 900, color: "#111", margin: "0 0 10px" };
const sub: React.CSSProperties = { fontSize: 15, color: "#555", lineHeight: 1.7, margin: "0 0 22px" };
const btn: React.CSSProperties = {
  width: "100%",
  padding: "15px 0",
  borderRadius: 100,
  border: "none",
  background: "#f472b6",
  color: "#fff",
  fontSize: 16,
  fontWeight: 900,
  cursor: "pointer",
  boxShadow: "0 6px 20px rgba(244,114,182,0.4)",
};
const fine: React.CSSProperties = { fontSize: 11, color: "#aaa", marginTop: 14, lineHeight: 1.5 };
