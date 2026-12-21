/** Operator console → Dashboard tab: the owner's at-a-glance financials.
 *  Handle, hold, payout ratio, CUTE$ circulation (players vs bots), active
 *  wallets, and a 7-day activity trend. Reads public balances + predictions. */
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";
import { Card, Stat, fmtCompact } from "./shared";

type Bal = { wallet_address: string; balance: number; lifetime_earned: number; lifetime_spent: number };
type Pred = { wallet_address: string; stake: number; payout: number | null; status: string; created_at: string };

const DAY = 86_400_000;

export function DashboardPanel() {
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
        supabase.from("predictions").select("wallet_address,stake,payout,status,created_at").order("created_at", { ascending: false }).limit(10000),
        supabase.from("house_bots").select("wallet_address"),
      ]);
      setBals((b ?? []) as Bal[]);
      setPreds((p ?? []) as Pred[]);
      setBotSet(new Set((bots ?? []).map((r: { wallet_address: string }) => r.wallet_address)));
    } catch (e) { setErr(e instanceof Error ? e.message : "load_failed"); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  const m = useMemo(() => {
    const now = Date.now();
    const settled = preds.filter(p => p.status !== "open");
    const open = preds.filter(p => p.status === "open");
    const handle = preds.reduce((s, p) => s + (p.stake || 0), 0);
    const settledStake = settled.reduce((s, p) => s + (p.stake || 0), 0);
    const paidOut = settled.reduce((s, p) => s + (p.payout || 0), 0);
    const openExposure = open.reduce((s, p) => s + (p.stake || 0), 0);
    const payoutRatio = settledStake > 0 ? paidOut / settledStake : 0;

    // Circulation from the (authoritative) balances table.
    const circulation = bals.reduce((s, r) => s + (Number(r.balance) || 0), 0);
    const botBal = bals.filter(r => botSet.has(r.wallet_address)).reduce((s, r) => s + (Number(r.balance) || 0), 0);
    const playerBal = circulation - botBal;
    const minted = bals.reduce((s, r) => s + (Number(r.lifetime_earned) || 0), 0);
    const burned = bals.reduce((s, r) => s + (Number(r.lifetime_spent) || 0), 0);

    // Active wallets (humans) by window.
    const humanPreds = preds.filter(p => !botSet.has(p.wallet_address));
    const activeIn = (ms: number) => new Set(humanPreds.filter(p => now - new Date(p.created_at).getTime() <= ms).map(p => p.wallet_address)).size;
    const dau = activeIn(DAY);
    const wau = activeIn(7 * DAY);
    const handle24 = humanPreds.filter(p => now - new Date(p.created_at).getTime() <= DAY).reduce((s, p) => s + (p.stake || 0), 0);
    const arpu = dau > 0 ? Math.round(handle24 / dau) : 0;

    // 7-day handle trend (human stakes by day).
    const days: { label: string; v: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const start = now - (i + 1) * DAY, end = now - i * DAY;
      const v = humanPreds.filter(p => { const t = new Date(p.created_at).getTime(); return t > start && t <= end; }).reduce((s, p) => s + (p.stake || 0), 0);
      days.push({ label: i === 0 ? "today" : `${i}d`, v });
    }
    return { handle, paidOut, settledStake, openExposure, payoutRatio, circulation, botBal, playerBal, minted, burned, dau, wau, arpu, days, settledN: settled.length };
  }, [bals, preds, botSet]);

  const maxDay = Math.max(1, ...m.days.map(d => d.v));

  return (
    <div>
      {err && <div style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#dc2626", padding: 10, borderRadius: 8, marginBottom: 16, fontSize: 13 }}>{err}</div>}

      <Card title="Volume & house" right={<span style={{ fontSize: 11, color: "#aaa" }}>{loading ? "Loading…" : "last 10k predictions"}</span>}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px,1fr))", gap: 12 }}>
          <Stat label="Handle (total wagered)" value={fmtCompact(m.handle)} color="#111" sub="CUTE$ staked across all bets" />
          <Stat label="Paid out (settled)" value={fmtCompact(m.paidOut)} color="#16a34a" />
          <Stat label="Payout ratio" value={`${Math.round(m.payoutRatio * 100)}%`} color={m.payoutRatio > 1 ? "#dc2626" : "#16a34a"} sub="paid ÷ staked (settled)" />
          <Stat label="Open exposure" value={fmtCompact(m.openExposure)} color="#f59e0b" sub="staked on live battles" />
          <Stat label="Settled bets" value={m.settledN.toLocaleString()} color="#666" />
        </div>
      </Card>

      <Card title="CUTE$ in circulation">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px,1fr))", gap: 12, marginBottom: 14 }}>
          <Stat label="Total circulating" value={fmtCompact(m.circulation)} color="#111" />
          <Stat label="Held by players" value={fmtCompact(m.playerBal)} color="#16a34a" />
          <Stat label="Held by bots" value={fmtCompact(m.botBal)} color="#7c3aed" />
          <Stat label="Minted all-time" value={fmtCompact(m.minted)} color="#666" sub="total ever credited" />
        </div>
        {/* players-vs-bots split bar */}
        <div style={{ display: "flex", height: 14, borderRadius: 100, overflow: "hidden", background: "#f3e8ff" }}>
          <div style={{ width: `${m.circulation > 0 ? (m.playerBal / m.circulation) * 100 : 0}%`, background: "linear-gradient(90deg,#22c55e,#16a34a)" }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 700, color: "#94a3b8", marginTop: 5 }}>
          <span>players {m.circulation > 0 ? Math.round((m.playerBal / m.circulation) * 100) : 0}%</span>
          <span>bots {m.circulation > 0 ? Math.round((m.botBal / m.circulation) * 100) : 0}%</span>
        </div>
      </Card>

      <Card title="Players & engagement">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px,1fr))", gap: 12, marginBottom: 18 }}>
          <Stat label="DAU (24h)" value={m.dau.toLocaleString()} color="#111" sub="human wallets that bet" />
          <Stat label="WAU (7d)" value={m.wau.toLocaleString()} color="#666" />
          <Stat label="ARPU (24h)" value={`${m.arpu.toLocaleString()}`} color="#16a34a" sub="avg CUTE$ wagered / active" />
        </div>
        <div style={{ fontSize: 11, fontWeight: 800, color: "#888", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>Handle — last 7 days (players)</div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 110 }}>
          {m.days.map((d, i) => (
            <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, height: "100%", justifyContent: "flex-end" }}>
              <div style={{ fontSize: 10, fontWeight: 800, color: "#666" }}>{fmtCompact(d.v)}</div>
              <div style={{ width: "70%", height: `${(d.v / maxDay) * 78}%`, minHeight: 2, background: "linear-gradient(180deg,#f472b6,#ec4899)", borderRadius: "6px 6px 0 0" }} />
              <div style={{ fontSize: 10, color: "#aaa", fontWeight: 700 }}>{d.label}</div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
