import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useLivePrices, fmtChange } from "../hooks/useLivePrices";
import { supabase } from "../lib/supabase";

const S = { fontFamily: "'Nunito', system-ui, sans-serif" };

type ArenaPlayer = { wallet: string; name: string; isBot: boolean; netFini: number; volume: number; totalPredictions: number; winRate: number };
type TopFini = { tokenId: number; wins: number; losses: number; level: number };

// 3. The 10 asset families — change24h is filled from live prices when available
const FAMILY_META: Record<string, { name: string; emoji: string; color: string }> = {
  BTC:   { name: "BTC",   emoji: "₿", color: "#f7931a" },
  ETH:   { name: "ETH",   emoji: "Ξ", color: "#627eea" },
  SOL:   { name: "SOL",   emoji: "◎", color: "#9945ff" },
  DOGE:  { name: "DOGE",  emoji: "🐕", color: "#c3a634" },
  BNB:   { name: "BNB",   emoji: "⬡", color: "#f3ba2f" },
  LINK:  { name: "LINK",  emoji: "🔗", color: "#2a5ada" },
  AVAX:  { name: "AVAX",  emoji: "🏔", color: "#e84142" },
  UNI:   { name: "UNI",   emoji: "🦄", color: "#ff007a" },
  MATIC: { name: "MATIC", emoji: "🔷", color: "#8247e5" },
  XTZ:   { name: "XTZ",   emoji: "🧊", color: "#a6e000" },
};

export function LeaderboardPage() {
  const { prices, loading: pricesLoading } = useLivePrices();
  const [arenaLadder, setArenaLadder] = useState<"profit" | "volume">("profit");
  const [players, setPlayers] = useState<ArenaPlayer[]>([]);
  const [topFinis, setTopFinis] = useState<TopFini[]>([]);
  const [loading, setLoading] = useState(true);

  // Real ladders from live data: per-wallet arena P&L from `predictions`
  // (bots labelled via house_bots), and most-battled Finis from `fini_records`.
  useEffect(() => {
    let on = true;
    (async () => {
      const [{ data: preds }, { data: bots }, { data: recs }] = await Promise.all([
        supabase.from("predictions").select("wallet_address,stake,payout,status").order("created_at", { ascending: false }).limit(10000),
        supabase.from("house_bots").select("wallet_address,handle"),
        supabase.from("fini_records").select("token_id,wins,losses,level").order("wins", { ascending: false }).limit(8),
      ]);
      if (!on) return;
      const handle = new Map((bots ?? []).map((b: { wallet_address: string; handle: string }) => [b.wallet_address, b.handle]));
      const agg = new Map<string, { staked: number; returned: number; settledStaked: number; settled: number; wins: number }>();
      for (const p of (preds ?? []) as { wallet_address: string; stake: number; payout: number | null; status: string }[]) {
        const e = agg.get(p.wallet_address) ?? { staked: 0, returned: 0, settledStaked: 0, settled: 0, wins: 0 };
        e.staked += p.stake || 0;
        // Net P&L counts SETTLED bets only — an open bet's stake isn't a loss yet
        // (its payout hasn't landed), otherwise the drip's open bets sink everyone.
        if (p.status !== "open") {
          e.settled += 1;
          e.settledStaked += p.stake || 0;
          e.returned += p.payout || 0;
          if ((p.payout ?? 0) > (p.stake || 0)) e.wins += 1;
        }
        agg.set(p.wallet_address, e);
      }
      const rows: ArenaPlayer[] = Array.from(agg.entries()).map(([wallet, e]) => ({
        wallet,
        name: handle.get(wallet) ?? `${wallet.slice(0, 6)}…${wallet.slice(-4)}`,
        isBot: handle.has(wallet),
        netFini: e.returned - e.settledStaked,
        volume: e.staked,
        totalPredictions: e.settled,
        winRate: e.settled > 0 ? e.wins / e.settled : 0,
      }));
      setPlayers(rows);
      setTopFinis(((recs ?? []) as { token_id: number; wins: number; losses: number; level: number }[]).map(r => ({ tokenId: r.token_id, wins: r.wins, losses: r.losses, level: r.level })));
      setLoading(false);
    })().catch(() => { if (on) setLoading(false); });
    return () => { on = false; };
  }, []);

  // Don't crown a $0.0000 "champion" before prices arrive (or when every
  // provider fails) — Section 3 shows a status panel instead.
  const pricesReady = Object.keys(prices).length > 0;

  // Two ladders, Polymarket-style: rank by profit (being right) OR by volume
  // (being active). Volume derived from prediction count × avg stake.
  const arenaPlayers = players
    .slice()
    .sort((a, b) => arenaLadder === "profit" ? b.netFini - a.netFini : b.volume - a.volume)
    .slice(0, 10)
    .map((p, i) => ({ ...p, rank: i + 1 }));

  // Build the 24h family ranking from live prices, sorted by % change desc.
  const familyRanking = Object.entries(FAMILY_META)
    .map(([sym, meta]) => ({
      sym,
      ...meta,
      change24h: prices[sym]?.usd_24h_change ?? 0,
      price: prices[sym]?.usd ?? 0,
    }))
    .sort((a, b) => b.change24h - a.change24h);

  return (
    <div style={{ ...S, background: "#f8f9fa", minHeight: "100vh" }}>
      {/* Header */}
      <div style={{ background: "#fff", borderBottom: "1px solid #f0f0f0", padding: "36px 48px 24px" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          <h1 style={{ fontSize: 30, fontWeight: 900, color: "#111", margin: 0 }}>🏅 Leaderboard</h1>
          <p style={{ fontSize: 14, color: "#888", marginTop: 6, marginBottom: 0, fontWeight: 500 }}>
            Top performers across the Fini universe — battle-tested.
          </p>
        </div>
      </div>

      {/* Body */}
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "32px 48px", display: "flex", flexDirection: "column", gap: 40 }}>

        {/* ─── Section 1 — Crypto Arena ───────────────────────────────────── */}
        <Section
          number={1}
          icon="🎯"
          title="Crypto Arena Champions"
          subtitle={arenaLadder === "profit" ? "Ranked by net CUTE$ won — being right pays" : "Ranked by total CUTE$ staked — the most active traders"}
          accent="#f472b6"
        >
          {/* Profit vs Volume ladder toggle */}
          <div style={{ display: "inline-flex", gap: 4, background: "#f3f4f6", borderRadius: 100, padding: 4, marginBottom: 12 }}>
            {(["profit", "volume"] as const).map(l => (
              <button key={l} onClick={() => setArenaLadder(l)} style={{
                padding: "6px 16px", borderRadius: 100, border: "none", cursor: "pointer",
                fontSize: 12, fontWeight: 800,
                background: arenaLadder === l ? "#fff" : "transparent",
                color: arenaLadder === l ? "#111" : "#888",
                boxShadow: arenaLadder === l ? "0 1px 4px rgba(0,0,0,0.10)" : "none",
              }}>
                {l === "profit" ? "💰 Most Profit" : "📊 Most Volume"}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {loading ? <Muted>Loading the ladder…</Muted>
              : arenaPlayers.length === 0 ? <Muted>No predictions yet — be the first to climb the ladder.</Muted>
              : arenaPlayers.map(p => <PlayerRow key={p.wallet} player={p} ladder={arenaLadder} />)}
          </div>
        </Section>

        {/* ─── Section 2 — Fight Club ─────────────────────────────────────── */}
        <Section
          number={2}
          icon="⚔️"
          title="Fight Club"
          subtitle="The most battle-tested Finis, ranked by wins"
          accent="#a78bfa"
        >
          <div style={{ background: "#fff", borderRadius: 16, border: "1.5px solid #f0f0f0", padding: 16 }}>
            {loading ? <Muted>Loading…</Muted>
              : topFinis.length === 0 ? <Muted>No Fight Club battles recorded yet.</Muted>
              : <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {topFinis.map((f, i) => <FiniWinRow key={f.tokenId} rank={i + 1} fini={f} />)}
                </div>}
          </div>
        </Section>

        {/* ─── Section 3 — Most Successful Family (24h) ───────────────────── */}
        <Section
          number={3}
          icon="📈"
          title="Most Successful Family · 24h"
          subtitle="Live ranking by 24-hour price change — pulled from CoinGecko + Coinbase + Binance"
          accent="#22c55e"
        >
          {pricesReady ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {/* Champion banner — top mover */}
              {familyRanking[0] && <FamilyChampionBanner family={familyRanking[0]} />}

              {/* Full ranking list */}
              <div style={{ background: "#fff", borderRadius: 16, border: "1.5px solid #f0f0f0", padding: 16 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {familyRanking.map((f, i) => <FamilyRow key={f.sym} rank={i + 1} family={f} />)}
                </div>
              </div>
            </div>
          ) : (
            <div style={{ background: "#fff", borderRadius: 16, border: "1.5px solid #f0f0f0", padding: "36px 24px", textAlign: "center" }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>{pricesLoading ? "⏳" : "📡"}</div>
              <div style={{ fontSize: 14, fontWeight: 800, color: "#111" }}>
                {pricesLoading ? "Loading live prices…" : "Live prices unavailable"}
              </div>
              <div style={{ fontSize: 12, color: "#888", marginTop: 4, fontWeight: 500 }}>
                {pricesLoading ? "Pulling from CoinGecko, Coinbase and Binance." : "All price providers failed — the ranking will appear when one recovers."}
              </div>
            </div>
          )}
        </Section>

      </div>
    </div>
  );
}

// ─── Row components ─────────────────────────────────────────────────────────

function PlayerRow({ player, ladder }: { player: ArenaPlayer & { rank: number }; ladder: "profit" | "volume" }) {
  const short = `${player.wallet.slice(0, 6)}…${player.wallet.slice(-4)}`;
  return (
    <Link to={`/p/${player.wallet}`} style={{
      display: "flex", alignItems: "center", gap: 14,
      padding: "12px 16px", borderRadius: 12,
      background: "#fff", border: "1.5px solid #f0f0f0",
      textDecoration: "none", color: "inherit",
    }}>
      <RankBadge rank={player.rank} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: "#111", display: "flex", alignItems: "center", gap: 6 }}>
          {player.name}
          {player.isBot && <span style={{ fontSize: 9, fontWeight: 800, color: "#7c3aed", background: "#f3e8ff", padding: "1px 6px", borderRadius: 100 }}>BOT</span>}
        </div>
        <div style={{ fontSize: 11, color: "#888", fontFamily: "monospace" }}>{short}</div>
      </div>
      <div style={{ textAlign: "right", flexShrink: 0 }}>
        {ladder === "profit" ? (
          <div style={{ fontSize: 15, fontWeight: 900, color: player.netFini >= 0 ? "#16a34a" : "#dc2626" }}>
            {player.netFini >= 0 ? "+" : ""}{player.netFini.toLocaleString()} <span style={{ fontSize: 10, color: "#888", fontWeight: 600 }}>CUTE$</span>
          </div>
        ) : (
          <div style={{ fontSize: 15, fontWeight: 900, color: "#854d0e" }}>
            {player.volume.toLocaleString()} <span style={{ fontSize: 10, color: "#888", fontWeight: 600 }}>CUTE$ vol</span>
          </div>
        )}
        <div style={{ fontSize: 10, color: "#aaa" }}>
          {player.totalPredictions} predictions · {Math.round(player.winRate * 100)}% win rate
        </div>
      </div>
    </Link>
  );
}

function FiniWinRow({ rank, fini }: { rank: number; fini: TopFini }) {
  const total = fini.wins + fini.losses;
  const wr = total > 0 ? Math.round((fini.wins / total) * 100) : 0;
  return (
    <Link to={`/fini/${fini.tokenId}`} style={{
      display: "flex", alignItems: "center", gap: 12, padding: "8px 12px", borderRadius: 8,
      textDecoration: "none", color: "inherit", transition: "background 0.12s",
    }}
      onMouseEnter={e => (e.currentTarget.style.background = "#fafafa")}
      onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
    >
      <RankBadge rank={rank} />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: "#111" }}>Fini #{fini.tokenId}</div>
        <div style={{ fontSize: 10, color: "#888" }}>Level {fini.level} · {wr}% win rate</div>
      </div>
      <div style={{ textAlign: "right", flexShrink: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 900, color: "#16a34a" }}>{fini.wins}</div>
        <div style={{ fontSize: 9, color: "#888", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}>wins</div>
      </div>
    </Link>
  );
}

function Muted({ children }: { children: React.ReactNode }) {
  return <div style={{ padding: "24px 8px", textAlign: "center", color: "#aaa", fontSize: 13, fontWeight: 600 }}>{children}</div>;
}

// ─── 24h family champion banner + row ──────────────────────────────────────

interface FamilyRanked { sym: string; name: string; emoji: string; color: string; change24h: number; price: number }

function FamilyChampionBanner({ family }: { family: FamilyRanked }) {
  const positive = family.change24h >= 0;
  return (
    <div style={{
      background: `linear-gradient(135deg, ${family.color}22, ${family.color}08)`,
      borderRadius: 20, padding: "24px 28px",
      border: `1.5px solid ${family.color}40`,
      display: "flex", alignItems: "center", gap: 20,
    }}>
      <div style={{
        width: 72, height: 72, borderRadius: "50%",
        background: family.color + "30", border: `3px solid ${family.color}`,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: 32, flexShrink: 0,
      }}>
        {family.emoji}
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: family.color, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 2 }}>
          👑 Today's biggest mover
        </div>
        <div style={{ fontSize: 24, fontWeight: 900, color: "#111" }}>{family.name}</div>
        <div style={{ fontSize: 12, color: "#666", marginTop: 2 }}>
          ${family.price > 1 ? family.price.toLocaleString("en-US", { maximumFractionDigits: 2 }) : family.price.toFixed(4)}
          <span style={{ color: positive ? "#16a34a" : "#dc2626", fontWeight: 800, marginLeft: 10 }}>
            {positive ? "▲" : "▼"} {fmtChange(family.change24h)}
          </span>
        </div>
      </div>
      <Link to={`/crypto/${family.sym.toLowerCase()}`} style={{
        padding: "10px 18px", borderRadius: 100,
        background: family.color, color: "#fff",
        fontSize: 13, fontWeight: 800, textDecoration: "none",
        flexShrink: 0,
      }}>
        View battles →
      </Link>
    </div>
  );
}

function FamilyRow({ rank, family }: { rank: number; family: FamilyRanked }) {
  const positive = family.change24h >= 0;
  return (
    <Link to={`/crypto/${family.sym.toLowerCase()}`} style={{
      display: "flex", alignItems: "center", gap: 12,
      padding: "8px 12px", borderRadius: 8,
      textDecoration: "none", color: "inherit",
      transition: "background 0.12s",
    }}
      onMouseEnter={e => (e.currentTarget.style.background = "#fafafa")}
      onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
    >
      <RankBadge rank={rank} />
      <div style={{
        width: 28, height: 28, borderRadius: "50%",
        background: family.color + "20", border: `1.5px solid ${family.color}`,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: 13, flexShrink: 0,
      }}>{family.emoji}</div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: "#111" }}>{family.name}</div>
      </div>
      <div style={{ fontSize: 12, color: "#666", fontFamily: "monospace", textAlign: "right", minWidth: 80 }}>
        ${family.price > 1 ? family.price.toLocaleString("en-US", { maximumFractionDigits: 2 }) : family.price.toFixed(4)}
      </div>
      <div style={{ fontSize: 13, color: positive ? "#16a34a" : "#dc2626", fontWeight: 800, textAlign: "right", minWidth: 70 }}>
        {positive ? "▲" : "▼"} {fmtChange(family.change24h)}
      </div>
    </Link>
  );
}

// ─── Layout helpers ────────────────────────────────────────────────────────

function Section({ number, icon, title, subtitle, accent, children }: {
  number: number; icon: string; title: string; subtitle: string; accent: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
        <div style={{
          width: 36, height: 36, borderRadius: "50%",
          background: accent + "20", color: accent,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 16, fontWeight: 900, flexShrink: 0,
        }}>
          {number}
        </div>
        <div>
          <div style={{ fontSize: 20, fontWeight: 900, color: "#111" }}>{icon} {title}</div>
          <div style={{ fontSize: 12, color: "#888", fontWeight: 500, marginTop: 2 }}>{subtitle}</div>
        </div>
      </div>
      {children}
    </section>
  );
}

function RankBadge({ rank, size = 22 }: { rank: number; size?: number }) {
  const top3 = rank <= 3;
  const bg = rank === 1 ? "#fde047" : rank === 2 ? "#d1d5db" : rank === 3 ? "#fdba74" : "#f3f4f6";
  const color = rank === 1 ? "#854d0e" : rank === 2 ? "#374151" : rank === 3 ? "#7c2d12" : "#888";
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%",
      background: bg, color, fontSize: size * 0.5, fontWeight: 800,
      display: "flex", alignItems: "center", justifyContent: "center",
      flexShrink: 0,
      boxShadow: top3 ? `0 0 0 1.5px ${color}30` : "none",
    }}>
      {rank}
    </div>
  );
}
