/** Operator console → Risk tab: live exposure per open battle, single-wallet
 *  concentration, abnormal win-rate flags, and a money-conservation check. */
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";
import { downloadCsv } from "../../lib/csv";
import { Card, Btn, Stat, fmtCompact } from "./shared";

type Bal = { wallet_address: string; balance: number; lifetime_earned: number; lifetime_spent: number };
type Pred = { wallet_address: string; battle_id: string; side: string; stake: number; payout: number | null; status: string };

export function RiskPanel() {
  const [bals, setBals] = useState<Bal[]>([]);
  const [preds, setPreds] = useState<Pred[]>([]);
  const [botSet, setBotSet] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    setLoading(true); setErr(null);
    try {
      const [{ data: b }, { data: p }, { data: bots }] = await Promise.all([
        supabase.from("fini_balances").select("wallet_address,balance,lifetime_earned,lifetime_spent").limit(5000),
        supabase.from("predictions").select("wallet_address,battle_id,side,stake,payout,status").order("created_at", { ascending: false }).limit(10000),
        supabase.from("house_bots").select("wallet_address"),
      ]);
      setBals((b ?? []) as Bal[]);
      setPreds((p ?? []) as Pred[]);
      setBotSet(new Set((bots ?? []).map((r: { wallet_address: string }) => r.wallet_address)));
    } catch (e) { setErr(e instanceof Error ? e.message : "load_failed"); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  // ── Reconciliation: Σ(earned − spent) must equal Σ(balance) ────────────────
  const recon = useMemo(() => {
    const balSum = bals.reduce((s, r) => s + (Number(r.balance) || 0), 0);
    const expected = bals.reduce((s, r) => s + ((Number(r.lifetime_earned) || 0) - (Number(r.lifetime_spent) || 0)), 0);
    return { balSum, expected, diff: balSum - expected };
  }, [bals]);

  // ── Open-battle exposure + concentration ───────────────────────────────────
  const exposure = useMemo(() => {
    const open = preds.filter(p => p.status === "open");
    const byBattle = new Map<string, { a: number; b: number; n: number; top: number; topWallet: string }>();
    for (const p of open) {
      const e = byBattle.get(p.battle_id) ?? { a: 0, b: 0, n: 0, top: 0, topWallet: "" };
      if (p.side === "A") e.a += p.stake; else e.b += p.stake;
      e.n += 1;
      if (p.stake > e.top) { e.top = p.stake; e.topWallet = p.wallet_address; }
      byBattle.set(p.battle_id, e);
    }
    return Array.from(byBattle.entries())
      .map(([battleId, e]) => {
        const total = e.a + e.b;
        return { battleId, ...e, total, concentration: total > 0 ? e.top / total : 0 };
      })
      .sort((x, y) => y.total - x.total);
  }, [preds]);

  // ── Abnormal win-rate flags (≥10 settled bets, ≥70% win) ───────────────────
  const flags = useMemo(() => {
    const byWallet = new Map<string, { settled: number; wins: number; staked: number }>();
    for (const p of preds) {
      if (p.status === "open") continue;
      const e = byWallet.get(p.wallet_address) ?? { settled: 0, wins: 0, staked: 0 };
      e.settled += 1; e.staked += p.stake; if ((p.payout ?? 0) > p.stake) e.wins += 1;
      byWallet.set(p.wallet_address, e);
    }
    return Array.from(byWallet.entries())
      .map(([wallet, e]) => ({ wallet, ...e, wr: e.settled > 0 ? e.wins / e.settled : 0, isBot: botSet.has(wallet) }))
      .filter(r => r.settled >= 10 && r.wr >= 0.7)
      .sort((a, b) => b.wr - a.wr)
      .slice(0, 20);
  }, [preds, botSet]);

  const totalOpenExposure = exposure.reduce((s, e) => s + e.total, 0);

  return (
    <div>
      {err && <div style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#dc2626", padding: 10, borderRadius: 8, marginBottom: 16, fontSize: 13 }}>{err}</div>}

      <Card title="Money-conservation check" right={<span style={{ fontSize: 11, color: "#aaa" }}>{loading ? "Loading…" : "live"}</span>}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px,1fr))", gap: 12 }}>
          <Stat label="Σ balances" value={fmtCompact(recon.balSum)} color="#111" />
          <Stat label="Σ (earned − spent)" value={fmtCompact(recon.expected)} color="#666" />
          <Stat label="Discrepancy" value={recon.diff === 0 ? "✓ 0 (balanced)" : fmtCompact(recon.diff)} color={recon.diff === 0 ? "#16a34a" : "#dc2626"} sub={recon.diff === 0 ? "ledger integrity holds" : "investigate — balances drifted from the ledger"} />
        </div>
      </Card>

      <Card title="Open-battle exposure" right={
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span style={{ fontSize: 12, fontWeight: 800, color: "#f59e0b" }}>{fmtCompact(totalOpenExposure)} CUTE$ at risk</span>
          <Btn small onClick={() => downloadCsv("exposure", exposure.map(e => ({
            battle: e.battleId, pool_total: e.total, pool_a: e.a, pool_b: e.b,
            positions: e.n, top_stake: e.top, top_wallet: e.topWallet, concentration_pct: Math.round(e.concentration * 100),
          })))} disabled={!exposure.length}>⬇ CSV</Btn>
        </div>
      }>
        {exposure.length === 0 ? <div style={{ color: "#999", fontSize: 13 }}>No open positions right now.</div> : (
          <div style={{ border: "1px solid #f0f0f0", borderRadius: 12, overflow: "hidden" }}>
            <div style={{ display: "flex", padding: "8px 14px", background: "#fafafa", fontSize: 10, fontWeight: 800, color: "#888", textTransform: "uppercase", letterSpacing: 0.5 }}>
              <span style={{ flex: 2 }}>Battle</span><span style={{ flex: 1, textAlign: "right" }}>Pool</span><span style={{ flex: 1.4, textAlign: "right" }}>A / B split</span><span style={{ flex: 1, textAlign: "right" }}>Top wallet</span>
            </div>
            {exposure.slice(0, 30).map(e => {
              const aPct = e.total > 0 ? Math.round((e.a / e.total) * 100) : 0;
              const hot = e.concentration >= 0.5;
              return (
                <div key={e.battleId} style={{ display: "flex", alignItems: "center", padding: "10px 14px", borderTop: "1px solid #f5f5f5", fontSize: 12 }}>
                  <span style={{ flex: 2, fontFamily: "monospace", color: "#111", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.battleId}</span>
                  <span style={{ flex: 1, textAlign: "right", fontWeight: 800 }}>{fmtCompact(e.total)}</span>
                  <span style={{ flex: 1.4, textAlign: "right", fontWeight: 700 }}><span style={{ color: "#16a34a" }}>{aPct}%</span> / <span style={{ color: "#dc2626" }}>{100 - aPct}%</span></span>
                  <span style={{ flex: 1, textAlign: "right", fontWeight: 800, color: hot ? "#dc2626" : "#666" }} title={e.topWallet}>
                    {Math.round(e.concentration * 100)}%{hot && " ⚠"}
                  </span>
                </div>
              );
            })}
          </div>
        )}
        <div style={{ fontSize: 11, color: "#aaa", marginTop: 8 }}>⚠ = one wallet holds ≥50% of a battle's pool (concentration risk).</div>
      </Card>

      <Card title="Abnormal win-rate watch" right={<span style={{ fontSize: 11, color: "#aaa" }}>≥10 settled · ≥70% win</span>}>
        {flags.length === 0 ? <div style={{ color: "#16a34a", fontSize: 13, fontWeight: 700 }}>✓ No wallets above the threshold.</div> : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {flags.map(f => (
              <div key={f.wallet} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", background: f.wr >= 0.85 ? "#fef2f2" : "#fffbeb", border: `1px solid ${f.wr >= 0.85 ? "#fecaca" : "#fde68a"}`, borderRadius: 8 }}>
                <span style={{ flex: 2, fontFamily: "monospace", fontSize: 12, fontWeight: 700 }}>{f.wallet.slice(0, 10)}…{f.wallet.slice(-4)}{f.isBot && <span style={{ marginLeft: 6, fontSize: 9, fontWeight: 800, color: "#7c3aed" }}>BOT</span>}</span>
                <span style={{ flex: 1, textAlign: "right", fontWeight: 900, color: "#dc2626" }}>{Math.round(f.wr * 100)}%</span>
                <span style={{ flex: 1, textAlign: "right", color: "#666", fontSize: 12 }}>{f.wins}/{f.settled}</span>
                <span style={{ flex: 1, textAlign: "right", color: "#666", fontSize: 12 }}>{fmtCompact(f.staked)} staked</span>
              </div>
            ))}
          </div>
        )}
        <div style={{ fontSize: 11, color: "#aaa", marginTop: 8 }}>Bots are expected to score high (it's their job) — focus on non-bot wallets here.</div>
      </Card>
    </div>
  );
}
