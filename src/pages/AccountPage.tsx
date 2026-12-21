import { useState } from "react";
import { Link } from "react-router-dom";
import { useUIStore } from "../state/uiStore";
import { useCoinStore } from "../state/coinStore";
import { useMyEntries } from "../state/myEntriesStore";
import { useFiniRecords } from "../state/finiRecords";
import { useWalletRoster } from "../hooks/useWalletRoster";
import { ConnectWalletButton } from "../components/ConnectWalletButton";

const S = { fontFamily: "'Nunito', system-ui, sans-serif" } as const;

export function AccountPage() {
  const { walletAddress } = useUIStore();
  const balance = useCoinStore(s => s.balance);
  const entries = useMyEntries(s => s.entries);
  const records = useFiniRecords(s => s.records);
  const { roster } = useWalletRoster(walletAddress);
  const [copied, setCopied] = useState(false);

  if (!walletAddress) {
    return (
      <div style={{ ...S, minHeight: "calc(100vh - 64px)", background: "#f8f9fa", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center", background: "#fff", borderRadius: 20, border: "1.5px solid #f0f0f0", padding: "48px 56px" }}>
          <div style={{ fontSize: 40 }}>👤</div>
          <div style={{ fontSize: 20, fontWeight: 900, color: "#111", margin: "12px 0 6px" }}>Connect your wallet</div>
          <div style={{ fontSize: 14, color: "#888", marginBottom: 20 }}>See your balance, record, and stats.</div>
          <ConnectWalletButton />
        </div>
      </div>
    );
  }

  // ── Arena record (Crypto Arena predictions) ────────────────────────────────
  const settled = entries.filter(e => e.status !== "open");
  const wins   = settled.filter(e => e.status === "won");
  const losses = settled.filter(e => e.status === "lost");
  const decided = wins.length + losses.length;
  const winRate = decided ? Math.round((wins.length / decided) * 100) : 0;
  const totalWagered = settled.reduce((s, e) => s + e.stake, 0);
  const totalWon  = wins.reduce((s, e) => s + (e.result?.payout ?? 0), 0);      // CUTE$ returned on wins
  const totalLost = losses.reduce((s, e) => s + e.stake, 0);                    // stake forfeited
  const netPnl = settled.reduce((s, e) => s + (e.result?.netProfit ?? 0), 0);

  // ── Fight Club record (aggregate across all owned Finis) ────────────────────
  const fc = Object.values(records).reduce(
    (a, r) => ({ w: a.w + r.wins, l: a.l + r.losses, d: a.d + r.draws }),
    { w: 0, l: 0, d: 0 },
  );

  const short = `${walletAddress.slice(0, 6)}…${walletAddress.slice(-4)}`;
  const finisOwned = roster?.length ?? 0;
  const copy = () => {
    navigator.clipboard?.writeText(walletAddress).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {});
  };

  return (
    <div style={{ ...S, minHeight: "calc(100vh - 64px)", background: "#f8f9fa", padding: "40px 24px" }}>
      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        {/* Identity header */}
        <div style={{ background: "#fff", borderRadius: 20, border: "1.5px solid #f0f0f0", padding: "24px 28px", display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap" }}>
          <div style={{ width: 56, height: 56, borderRadius: "50%", background: "linear-gradient(135deg,#f472b6,#a78bfa)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, color: "#fff" }}>👤</div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ fontSize: 24, fontWeight: 900, color: "#111" }}>My Account</div>
            <button onClick={copy} title="Copy wallet address" style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 4, padding: "4px 10px", borderRadius: 100, border: "1px solid #eee", background: "#fafafa", color: "#666", fontFamily: "monospace", fontSize: 12, cursor: "pointer" }}>
              {short} <span style={{ fontWeight: 700 }}>{copied ? "✓ copied" : "⧉"}</span>
            </button>
          </div>
          <Link to="/claim" style={{ padding: "10px 18px", borderRadius: 100, background: "#f472b6", color: "#fff", fontWeight: 800, fontSize: 14, textDecoration: "none" }}>Claim CUTE$ →</Link>
        </div>

        {/* Headline metrics */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginTop: 16 }}>
          <Metric label="CUTE$ balance" value={balance.toLocaleString()} color="#f59e0b" />
          <Metric label="Net P&L (arena)" value={`${netPnl >= 0 ? "+" : ""}${netPnl.toLocaleString()}`} color={netPnl > 0 ? "#16a34a" : netPnl < 0 ? "#dc2626" : "#111"} sub="CUTE$" />
          <Metric label="Finis owned" value={finisOwned.toLocaleString()} color="#a78bfa" />
          <Metric label="Arena win rate" value={decided ? `${winRate}%` : "—"} color="#3b82f6" sub={decided ? `${wins.length}W · ${losses.length}L` : "no games yet"} />
        </div>

        {/* Crypto Arena breakdown */}
        <Section title="🪙 Crypto Arena" subtitle="Your prediction record and CUTE$ flow">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
            <StatCell label="Games played" value={settled.length} />
            <StatCell label="Won" value={wins.length} color="#16a34a" />
            <StatCell label="Lost" value={losses.length} color="#dc2626" />
            <StatCell label="Total wagered" value={totalWagered.toLocaleString()} sub="CUTE$" />
            <StatCell label="Total won" value={`+${totalWon.toLocaleString()}`} sub="CUTE$" color="#16a34a" />
            <StatCell label="Total lost" value={`−${totalLost.toLocaleString()}`} sub="CUTE$" color="#dc2626" />
          </div>
          {settled.length === 0 && <Empty>No settled predictions yet. <Link to="/crypto" style={{ color: "#f472b6", fontWeight: 800 }}>Enter the arena →</Link></Empty>}
        </Section>

        {/* Fight Club breakdown */}
        <Section title="⚔️ Fight Club" subtitle="Combined battle record across your Finis">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
            <StatCell label="Wins" value={fc.w} color="#16a34a" />
            <StatCell label="Losses" value={fc.l} color="#dc2626" />
            <StatCell label="Draws" value={fc.d} color="#888" />
          </div>
          {fc.w + fc.l + fc.d === 0 && <Empty>No Fight Club battles yet. <Link to="/fight-club" style={{ color: "#f472b6", fontWeight: 800 }}>Enter the arena →</Link></Empty>}
        </Section>
      </div>
    </div>
  );
}

function Metric({ label, value, color, sub }: { label: string; value: string; color: string; sub?: string }) {
  return (
    <div style={{ background: "#fff", borderRadius: 16, border: "1.5px solid #f0f0f0", padding: "16px 18px" }}>
      <div style={{ fontSize: 11, fontWeight: 800, color: "#999", textTransform: "uppercase", letterSpacing: 0.5 }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 900, color, marginTop: 6 }}>{value}{sub && <span style={{ fontSize: 12, fontWeight: 700, color: "#bbb", marginLeft: 4 }}>{sub}</span>}</div>
    </div>
  );
}

function StatCell({ label, value, sub, color = "#111" }: { label: string; value: string | number; sub?: string; color?: string }) {
  return (
    <div style={{ background: "#fafafa", borderRadius: 12, padding: "14px 16px" }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: "#999", textTransform: "uppercase", letterSpacing: 0.4 }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 900, color, marginTop: 4 }}>{value}{sub && <span style={{ fontSize: 11, fontWeight: 700, color: "#bbb", marginLeft: 3 }}>{sub}</span>}</div>
    </div>
  );
}

function Section({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div style={{ background: "#fff", borderRadius: 20, border: "1.5px solid #f0f0f0", padding: "22px 26px", marginTop: 16 }}>
      <div style={{ fontSize: 17, fontWeight: 900, color: "#111" }}>{title}</div>
      <div style={{ fontSize: 12, color: "#aaa", marginTop: 2, marginBottom: 16 }}>{subtitle}</div>
      {children}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize: 13, color: "#999", fontWeight: 600, marginTop: 12 }}>{children}</div>;
}
