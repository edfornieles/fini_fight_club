import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useDisconnect } from "wagmi";
import { useUIStore } from "../state/uiStore";

/** Wallet connect button + disconnect bridge — lazy-loaded only when `!CUTE_MODE`. */
export default function WalletControls({
  walletAddress,
  walletDropdownOpen,
  setWalletDropdown,
  onNavigate,
}: {
  walletAddress: string | null;
  walletDropdownOpen: boolean;
  setWalletDropdown: (open: boolean) => void;
  onNavigate: (to: string) => void;
}) {
  const { disconnect } = useDisconnect();
  const disconnectWallet = useUIStore((s) => s.disconnectWallet);
  const short = walletAddress ? `${walletAddress.slice(0, 6)}…${walletAddress.slice(-4)}` : null;

  if (!walletAddress) {
    return (
      <ConnectButton
        label="Connect Wallet"
        chainStatus="none"
        accountStatus="address"
        showBalance={false}
      />
    );
  }

  return (
    <>
      <button onClick={() => setWalletDropdown(!walletDropdownOpen)} style={{
        background: "#fce8f3", color: "#111",
        border: "1.5px solid #f472b6", borderRadius: 100,
        padding: "9px 18px", fontSize: 14, fontWeight: 700,
        cursor: "pointer", display: "flex", alignItems: "center", gap: 8,
      }}>
        {short}
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M2 4l4 4 4-4" stroke="#f472b6" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {walletDropdownOpen && (
        <div style={{
          position: "absolute", top: "calc(100% + 8px)", right: 0,
          background: "#fff", border: "1.5px solid #f0e0ea",
          borderRadius: 16, boxShadow: "0 8px 32px rgba(0,0,0,0.10)",
          minWidth: 200, overflow: "hidden", zIndex: 300,
        }}>
          {[
            { icon: "👤", label: "Profile", action: () => { setWalletDropdown(false); onNavigate("/profile"); } },
            { icon: "🐾", label: "My Stable", action: () => { setWalletDropdown(false); onNavigate("/account"); } },
            { icon: "🪙", label: "Claim CUTE$", action: () => { setWalletDropdown(false); onNavigate("/claim"); } },
            { icon: "→", label: "Logout", action: () => { disconnect(); disconnectWallet(); } },
          ].map(({ icon, label, action }) => (
            <button key={label} onClick={action} style={{
              width: "100%", textAlign: "left", background: "none", border: "none",
              padding: "13px 20px", fontSize: 14, fontWeight: 600, color: "#111",
              cursor: "pointer", display: "flex", alignItems: "center", gap: 12,
              borderBottom: label !== "Logout" ? "1px solid #f5eaf0" : "none",
            }}
              onMouseEnter={e => (e.currentTarget.style.background = "#fdf0f7")}
              onMouseLeave={e => (e.currentTarget.style.background = "none")}
            >
              <span style={{ fontSize: 16 }}>{icon}</span>
              {label}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
