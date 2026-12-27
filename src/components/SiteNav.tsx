import { StarsChip } from "./StarsChip";
import { Link } from "react-router-dom";
import { useAccount } from "../state/accountStore";
import "./siteNav.css";

export function SiteNav() {
  return (
    <nav className="site-nav" style={{
      fontFamily: "'Nunito', system-ui, sans-serif",
      background: "#fff",
      display: "flex", alignItems: "center", justifyContent: "space-between",
      padding: "0 32px", height: 64,
      borderBottom: "1px solid #f0f0f0",
      position: "sticky", top: 0, zIndex: 200,
    }}>
      {/* Logo */}
      <Link to="/" aria-label="Finiboo home" style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", lineHeight: 0 }}>
        <img src="/finiboo-logo.svg" alt="Finiboo" width={121} height={30} style={{ height: 30, width: "auto" }} />
      </Link>

      {/* Nav links */}
      <div className="site-nav-links" style={{ display: "flex", alignItems: "center", gap: 24, fontSize: 14, fontWeight: 600, color: "#111", whiteSpace: "nowrap" }}>
        <NavLink to="/start" dot="#f472b6" label="My Guys" />
        <NavLink to="/play" dot="#4ade80" label="Play" />
        <NavLink to="/collection" dot="#facc15" label="Collection" />
        <NavLink to="/leaderboard" dot="#f97316" label="Leaderboard" />
      </div>

      {/* Stars + account */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
        <StarsChip />
        <AccountButtons />
      </div>
    </nav>
  );
}

const pill = {
  border: "none", borderRadius: 100, padding: "9px 18px", cursor: "pointer",
  fontFamily: "inherit", fontSize: 14, fontWeight: 700, whiteSpace: "nowrap",
} as const;

/** Log in with Google or email. "My Guys" is in the menu. */
function AccountButtons() {
  const { email, logOut } = useAccount();
  if (email)
    return (
      <button onClick={() => void logOut()} title={email} style={{ ...pill, background: "none", color: "#555" }}>
        Log out
      </button>
    );
  return (
    <Link to="/start?login=1" style={{ ...pill, display: "block", background: "#f4a6c4", color: "#111", textDecoration: "none" }}>
      Log in / Sign up
    </Link>
  );
}

function NavLink({ to, dot, label }: { to: string; dot: string; label: string }) {
  return (
    <Link to={to} style={{ display: "flex", alignItems: "center", gap: 6, color: "#111", textDecoration: "none", fontWeight: 600, fontSize: 15 }}
      onMouseEnter={e => (e.currentTarget.style.opacity = "0.7")}
      onMouseLeave={e => (e.currentTarget.style.opacity = "1")}
    >
      <span style={{ width: 8, height: 8, borderRadius: "50%", background: dot, flexShrink: 0 }} />
      {label}
    </Link>
  );
}

