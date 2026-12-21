/** Operator console → Players tab: search any wallet, see its full record, fund it.
 *  Reads the public balances + predictions tables; funding goes through admin-ops. */
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";
import { api } from "../../lib/api";
import { downloadCsv } from "../../lib/csv";
import { Card, Btn, Stat, fmtPl } from "./shared";

type Bal = { wallet_address: string; balance: number; lifetime_earned: number; lifetime_spent: number };
type Pred = { wallet_address: string; battle_id: string; side: string; stake: number; payout: number | null; status: string; created_at: string };
type Row = Bal & { isBot: boolean; bets: number; settled: number; wins: number; staked: number; net: number };

export function PlayersPanel({ canWrite }: { canWrite: boolean }) {
  const [bals, setBals] = useState<Bal[]>([]);
  const [preds, setPreds] = useState<Pred[]>([]);
  const [botSet, setBotSet] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [showBots, setShowBots] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    setLoading(true); setErr(null);
    try {
      const [{ data: b }, { data: p }, { data: bots }] = await Promise.all([
        supabase.from("fini_balances").select("wallet_address,balance,lifetime_earned,lifetime_spent").limit(5000),
        supabase.from("predictions").select("wallet_address,battle_id,side,stake,payout,status,created_at").order("created_at", { ascending: false }).limit(10000),
        supabase.from("house_bots").select("wallet_address"),
      ]);
      setBals((b ?? []) as Bal[]);
      setPreds((p ?? []) as Pred[]);
      setBotSet(new Set((bots ?? []).map((r: { wallet_address: string }) => r.wallet_address)));
    } catch (e) { setErr(e instanceof Error ? e.message : "load_failed"); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  const rows = useMemo<Row[]>(() => {
    const byWallet = new Map<string, Pred[]>();
    for (const p of preds) { const a = byWallet.get(p.wallet_address) ?? []; a.push(p); byWallet.set(p.wallet_address, a); }
    return bals.map(b => {
      const ps = byWallet.get(b.wallet_address) ?? [];
      const settledPs = ps.filter(p => p.status !== "open");
      // Net P&L = returned − staked over settled bets — the SAME definition the
      // player sees in their Profile "Net result" (was wrongly balance−earned = −spent).
      const settledStaked = settledPs.reduce((s, p) => s + (p.stake || 0), 0);
      const returned = settledPs.reduce((s, p) => s + (p.payout || 0), 0);
      return {
        ...b,
        isBot: botSet.has(b.wallet_address),
        bets: ps.length,
        settled: settledPs.length,
        wins: settledPs.filter(p => (p.payout ?? 0) > p.stake).length,
        staked: ps.reduce((s, p) => s + (p.stake || 0), 0),
        net: returned - settledStaked,
      };
    });
  }, [bals, preds, botSet]);

  const filtered = rows
    .filter(r => showBots || !r.isBot)
    .filter(r => !q || r.wallet_address.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.balance - a.balance);

  const players = rows.filter(r => !r.isBot);
  const totalPlayerBal = players.reduce((s, r) => s + (Number(r.balance) || 0), 0);

  async function fund(wallet: string, amount: number) {
    setBusy(wallet); setErr(null);
    try { await api.admin.walletFund(wallet, amount); await load(); }
    catch (e) { setErr(e instanceof Error ? e.message : "fund_failed"); }
    finally { setBusy(null); }
  }

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px,1fr))", gap: 12, marginBottom: 16 }}>
        <Stat label="Players" value={players.length.toLocaleString()} color="#111" />
        <Stat label="Player balance" value={totalPlayerBal.toLocaleString()} color="#16a34a" sub="CUTE$ held by players" />
        <Stat label="Bettors (with a bet)" value={players.filter(r => r.bets > 0).length.toLocaleString()} color="#666" />
      </div>

      <Card title="Players" right={
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <label style={{ fontSize: 12, fontWeight: 700, color: "#666", display: "flex", gap: 6, alignItems: "center" }}>
            <input type="checkbox" checked={showBots} onChange={e => setShowBots(e.target.checked)} /> include bots
          </label>
          <Btn small onClick={() => downloadCsv("players", filtered.map(r => ({
            wallet: r.wallet_address, is_bot: r.isBot, balance: r.balance,
            received: r.lifetime_earned, spent: r.lifetime_spent, net: r.net,
            bets: r.bets, settled: r.settled, wins: r.wins, staked: r.staked,
          })))} disabled={!filtered.length}>⬇ Players CSV</Btn>
          <Btn small onClick={() => downloadCsv("bets", preds.map(p => ({
            wallet: p.wallet_address, battle: p.battle_id, side: p.side,
            stake: p.stake, payout: p.payout ?? "", status: p.status, placed_at: p.created_at,
          })))} disabled={!preds.length}>⬇ Bets CSV</Btn>
          <Btn small onClick={load} disabled={loading}>{loading ? "Loading…" : "↻ Refresh"}</Btn>
        </div>
      }>
        {err && <div style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#dc2626", padding: 10, borderRadius: 8, marginBottom: 12, fontSize: 13 }}>{err}</div>}
        <input
          value={q} onChange={e => setQ(e.target.value)} placeholder="Search wallet address…"
          style={{ width: "100%", padding: "10px 12px", border: "1px solid #e5e7eb", borderRadius: 8, fontSize: 13, marginBottom: 12, boxSizing: "border-box" }}
        />
        <div style={{ fontSize: 11, color: "#aaa", marginBottom: 8 }}>Showing {filtered.length} · stats from the last 10k predictions</div>
        <div style={{ border: "1px solid #f0f0f0", borderRadius: 12, overflow: "hidden" }}>
          {filtered.slice(0, 200).map(r => {
            const wr = r.settled > 0 ? Math.round((r.wins / r.settled) * 100) : null;
            const open = expanded === r.wallet_address;
            return (
              <div key={r.wallet_address}>
                <div onClick={() => setExpanded(open ? null : r.wallet_address)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 14px", borderBottom: "1px solid #f5f5f5", cursor: "pointer" }}>
                  <span style={{ width: 12, color: "#bbb", fontSize: 10 }}>{open ? "▼" : "▶"}</span>
                  <div style={{ flex: 2, fontFamily: "monospace", fontSize: 12, fontWeight: 700, color: "#111" }}>
                    {r.wallet_address.slice(0, 10)}…{r.wallet_address.slice(-4)}
                    {r.isBot && <span style={{ marginLeft: 6, fontSize: 9, fontWeight: 800, color: "#7c3aed", background: "#f3e8ff", padding: "1px 6px", borderRadius: 100 }}>BOT</span>}
                  </div>
                  <div style={{ flex: 1, textAlign: "right", fontWeight: 800, color: "#111" }}>{Number(r.balance).toLocaleString()}</div>
                  <div style={{ flex: 1, textAlign: "right", fontWeight: 800, color: r.net >= 0 ? "#16a34a" : "#dc2626" }}>{fmtPl(r.net)}</div>
                  <div style={{ flex: 0.7, textAlign: "right", color: "#666", fontWeight: 600, fontSize: 12 }}>{r.bets}</div>
                  <div style={{ flex: 0.6, textAlign: "right", fontWeight: 700, color: wr == null ? "#999" : wr >= 55 ? "#16a34a" : wr <= 45 ? "#dc2626" : "#666" }}>{wr == null ? "—" : `${wr}%`}</div>
                </div>
                {open && (
                  <div style={{ background: "#fafafa", padding: "14px 18px", borderBottom: "1px solid #f0f0f0" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))", gap: 10, fontSize: 12, marginBottom: 12 }}>
                      <KVm k="Received (all-time)" v={Number(r.lifetime_earned).toLocaleString()} />
                      <KVm k="Spent (all-time)" v={Number(r.lifetime_spent).toLocaleString()} />
                      <KVm k="Total staked" v={r.staked.toLocaleString()} />
                      <KVm k="Record" v={`${r.wins}W · ${r.settled - r.wins}L of ${r.settled}`} />
                    </div>
                    {canWrite ? (
                      <FundControls wallet={r.wallet_address} busy={busy === r.wallet_address} onFund={fund} />
                    ) : (
                      <div style={{ fontSize: 11, color: "#999", fontStyle: "italic" }}>Connect an admin wallet to fund this player.</div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {filtered.length === 0 && !loading && <div style={{ padding: 40, textAlign: "center", color: "#999" }}>No matching wallets.</div>}
        </div>
      </Card>
    </div>
  );
}

function KVm({ k, v }: { k: string; v: string }) {
  return <div><div style={{ color: "#888", fontWeight: 700, textTransform: "uppercase", fontSize: 10, letterSpacing: 0.5 }}>{k}</div><div style={{ color: "#111", fontWeight: 800 }}>{v}</div></div>;
}

function FundControls({ wallet, busy, onFund }: { wallet: string; busy: boolean; onFund: (w: string, n: number) => void }) {
  const [amt, setAmt] = useState("1000");
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <span style={{ fontSize: 12, fontWeight: 700, color: "#666" }}>Fund</span>
      <input value={amt} onChange={e => setAmt(e.target.value)} style={{ width: 100, padding: "6px 8px", border: "1px solid #ddd", borderRadius: 6, fontSize: 12, fontWeight: 700 }} />
      <Btn small tone="primary" disabled={busy || !(Number(amt) > 0)} onClick={() => onFund(wallet, Math.round(Number(amt)))}>{busy ? "Funding…" : `+ Credit ${Number(amt) > 0 ? Math.round(Number(amt)).toLocaleString() : ""} CUTE$`}</Btn>
    </div>
  );
}
