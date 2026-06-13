import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { useParams, Link } from "react-router-dom";
import { ArenaErrorBoundary } from "../components/three/ArenaErrorBoundary";
const CryptoArenaBattle3D = lazy(() => import("../components/three/CryptoArenaBattle3D"));
import { getBattleById, ASSET_META } from "../data/mockBattles";
import { useUIStore } from "../state/uiStore";
import { ResolutionAuditPanel } from "../components/ResolutionAuditPanel";
import { MOCK_INSTANCES } from "../data/mockBattleInstances";
import { useCoinStore, fmtCoin } from "../state/coinStore";
import { useMyEntries, positionValue } from "../state/myEntriesStore";
import { Confetti } from "../components/Confetti";
import { api } from "../lib/api";
import { LiveMarketCard } from "../components/PriceGraph";
import { WinnerBanner } from "../components/WinnerBanner";
import { RelatedMarkets } from "../components/RelatedMarkets";
import { PastResolutions } from "../components/PastResolutions";
import { useLiveActivity, getBattleVolume } from "../hooks/useLiveActivity";
import { oddsSeries, recordOdds } from "../lib/oddsHistory";
import { findNextBattle } from "../lib/nextBattle";
import { OddsLineGraph, PoolDepth, LiveBetTicker, FlashNum } from "../components/LivingMarket";
import { useLivePrices } from "../hooks/useLivePrices";
import { useCryptoSim, useSimBattles, useSimFeed, battleEndsAtMs } from "../data/cryptoSim";
import type { TickerEvent } from "../components/LivingMarket";
import { openingFor, intraWindowReturn } from "../lib/openingPrices";
import { getCachedPrices } from "../lib/priceProviders";
import { useConnectModal } from "@rainbow-me/rainbowkit";
import { isOnline } from "../lib/supabase";
import { fetchInstanceAudit } from "../data/arenaServer";
import type { BattleInstance } from "../game/priceIntegrity";

const S: React.CSSProperties = { fontFamily: "'Nunito', system-ui, sans-serif" };

const ASSET_COLORS: Record<string, string> = {
  BTC: "#f7931a", ETH: "#627eea", SOL: "#9945ff", DOGE: "#c3a634",
  LINK: "#2a5ada", UNI: "#ff007a", AVAX: "#e84142", BNB: "#f3ba2f",
  MATIC: "#8247e5", XTZ: "#a6e000",
};

/** Map a predict-place failure into a player-friendly message. */
function friendlyPlaceError(e: unknown): string {
  const msg = (e instanceof Error ? e.message : String(e)).toLowerCase();
  if (msg.includes("unauthorized") || msg.includes("token") || msg.includes("401")) {
    return "Connect your wallet to place a prediction.";
  }
  if (msg.includes("insufficient")) return "Not enough CUTE$ to place this prediction.";
  if (msg.includes("cutoff") || msg.includes("closed")) return "This battle just closed — predictions are locked.";
  if (msg.includes("not_found")) return "This battle is no longer available.";
  if (msg.includes("offline")) return "You're offline — reconnect and try again.";
  return "Couldn't place your prediction. Please try again.";
}


export function BattlePage() {
  const { battleId = "" } = useParams<{ battleId: string }>();
  const { walletAddress } = useUIStore();
  // Keep the live price feed polling while on this page so the velocity tracker
  // (which powers the price graph + % readouts) has fresh data even if the user
  // landed here directly without visiting the Crypto Arena first.
  useLivePrices();
  // Read the LIVE battle from the sim store so odds / volume / momentum update
  // in real time (and match what /crypto shows). Boot the sim if it isn't
  // already running (direct landing on this page). Fall back to the static
  // seed only if the sim hasn't produced this battle yet.
  const startSim = useCryptoSim(s => s.start);
  useEffect(() => { startSim(); }, [startSim]);
  const simBattles = useSimBattles();
  const [serverBattle, setServerBattle] = useState<ReturnType<typeof getBattleById> | null>(null);
  // Local-first lookup, then fall back to Supabase for resolved server-spawned
  // instances (e.g. visiting /battle/btc-updown-1h:2026-05-29 from the Past
  // Resolutions picker — that ID isn't in the sim or the mock list).
  const battle = simBattles.find(b => b.id === battleId) ?? getBattleById(battleId) ?? serverBattle;
  useEffect(() => {
    if (!battleId) return;
    if (simBattles.find(b => b.id === battleId)) { setServerBattle(null); return; }
    if (getBattleById(battleId)) { setServerBattle(null); return; }
    // Pull from Supabase battle_instances. Map to the client Battle shape so
    // the rest of the page renders unchanged.
    let alive = true;
    (async () => {
      try {
        const { supabase } = await import("../lib/supabase");
        const { data } = await supabase
          .from("battle_instances")
          .select("id,template_id,asset_a,asset_b,start_time,end_time,status,winning_side,official_start_price_a,official_end_price_a,official_start_price_b,official_end_price_b")
          .eq("id", battleId)
          .maybeSingle();
        if (!alive || !data) return;
        const totalDurationMs = new Date(data.end_time).getTime() - new Date(data.start_time).getTime();
        const isOutperform = !!data.asset_b;
        const durMin = Math.round(totalDurationMs / 60_000);
        const durLabel = durMin >= 60 ? `${Math.round(durMin / 60)}h` : `${durMin}m`;
        const sideALabel = isOutperform ? data.asset_a : "Up";
        const sideBLabel = isOutperform ? data.asset_b : "Down";
        setServerBattle({
          id: data.id,
          title: isOutperform ? `${data.asset_a} vs ${data.asset_b}` : `${data.asset_a} ${data.status === "resolved" ? "(resolved)" : ""}`,
          question: isOutperform
            ? `Did ${data.asset_a} outperform ${data.asset_b}?`
            : `Did ${data.asset_a} close higher than open?`,
          type: isOutperform ? "outperform" : "updown",
          status: data.status === "resolved" ? "resolved" : "live",
          assets: isOutperform ? [data.asset_a, data.asset_b!] : [data.asset_a],
          sideA: { label: sideALabel, pct: 50, color: "#22c55e" },
          sideB: { label: sideBLabel, pct: 50, color: "#ef4444" },
          volumeK: 0,
          endsInMs: Math.max(0, new Date(data.end_time).getTime() - Date.now()),
          familyA: data.asset_a,
          familyB: data.asset_b ?? undefined,
          durationLabel: durLabel,
          officialStartPrice: data.official_start_price_a ?? null,
          officialEndPrice: data.official_end_price_a ?? null,
        });
      } catch { /* leave null — "not found" UI will show */ }
    })();
    return () => { alive = false; };
  }, [battleId, simBattles]);
  const [stake, setStake] = useState("100");
  const [selectedSide, setSelectedSide] = useState<"A" | "B" | null>(null);
  const [predicting, setPredicting] = useState(false);
  const [predictResult, setPredictResult] = useState<{ ok: true; side: "A" | "B"; stake: number } | { ok: false; error: string } | null>(null);
  const { openConnectModal } = useConnectModal();
  const [showAdd, setShowAdd] = useState(false);
  const [addAmount, setAddAmount] = useState("100");
  const [showConfetti, setShowConfetti] = useState(false);
  const celebratedRef = useRef<string | null>(null);

  async function placePrediction() {
    if (!selectedSide || !battle) return;
    setPredicting(true);
    setPredictResult(null);
    const amount = Math.round(Number(stake));
    // Reject empty / zero / NaN stakes — a 0 bet was previously placeable.
    if (!Number.isFinite(amount) || amount < 1) {
      setPredictResult({ ok: false, error: "Enter a stake of at least 1 CUTE$." });
      setPredicting(false);
      return;
    }
    // Server-cutoff parity: lock entries in the final 30s before the battle ends.
    if (battleEndsAtMs(battle.id, battle.endsInMs) - Date.now() < 30_000) {
      setPredictResult({ ok: false, error: "Predictions are locked in the final 30 seconds." });
      setPredicting(false);
      return;
    }
    const lockedPct = selectedSide === "A" ? battle.sideA.pct : battle.sideB.pct;
    const idemKey = `predict:${battle.id}:${selectedSide}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;

    // Parse "15m"/"1h"/"2h" → ms (battle duration, for the progress bar).
    const parseDur = (label?: string) => {
      if (!label) return battle!.endsInMs;
      const m = /^(\d+)(m|h)$/.exec(label.trim());
      if (!m) return battle!.endsInMs;
      const n = Number(m[1]);
      return m[2] === "h" ? n * 3_600_000 : n * 60_000;
    };
    // Record the entry locally for "My Active Battles" (a display mirror — when
    // online the server balance + settlement are authoritative). Re-point the
    // entries store at the active wallet first so it lands on the right list.
    const persistEntry = (side: "A" | "B", stake: number, entryPct?: number) => {
      if (walletAddress && useMyEntries.getState().activeWallet !== walletAddress.toLowerCase()) {
        useMyEntries.getState().useWallet(walletAddress);
      }
      useMyEntries.getState().add({
        battleId: battle.id,
        battleTitle: battle.title,
        side,
        sideLabel: side === "A" ? battle.sideA.label : battle.sideB.label,
        stake,
        entryPct: entryPct ?? (side === "A" ? battle.sideA.pct : battle.sideB.pct),
        endsAt: Date.now() + battle.endsInMs,
        durationMs: parseDur(battle.durationLabel),
      });
    };

    // ── Online: SERVER-AUTHORITATIVE ─────────────────────────────────────────
    // predict-place debits + records the prediction on the server (requires a
    // SIWE session). Humans land in the SAME pool as the house bots. The odds
    // are LOCKED SERVER-SIDE from the live pool (the client's lockedPct is
    // advisory); we adopt the echoed figure so the local entry shows the same
    // multiplier the server will actually pay. No optimistic local debit.
    if (isOnline) {
      let serverLocked: number | undefined;
      try {
        const r = await api.predictPlace({ battleId: battle.id, side: selectedSide, stake: amount, lockedPct, idempotencyKey: idemKey });
        serverLocked = r.lockedPct;
      } catch (e) {
        setPredictResult({ ok: false, error: friendlyPlaceError(e) });
        setPredicting(false);
        return;
      }
      persistEntry(selectedSide, amount, serverLocked);
      const wallet = useUIStore.getState().walletAddress;
      if (wallet) await useCoinStore.getState().refresh(wallet);
      setPredictResult({ ok: true, side: selectedSide, stake: amount });
      setPredicting(false);
      return;
    }

    // ── Offline/dev fallback: settle LOCALLY ─────────────────────────────────
    const balance = useCoinStore.getState().balance;
    if (balance < amount) {
      setPredictResult({ ok: false, error: "Not enough CUTE$ to place this prediction." });
      setPredicting(false);
      return;
    }
    useCoinStore.getState().spend(amount);
    persistEntry(selectedSide, amount);
    setPredictResult({ ok: true, side: selectedSide, stake: amount });
    setPredicting(false);
  }

  // Hooks below must run on every render — declaring them after the `!battle`
  // guard would change the hook count between the pre-load render (battle=null)
  // and the loaded render, tripping React error #310.
  const [nowMs, setNowMs] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const playerEntry = useMyEntries(s => s.entries.find(e => e.battleId === battle?.id));
  const walletBalance = useCoinStore(s => s.balance);
  const arenaFeePct = useCoinStore(s => s.economy.arenaFeePct);
  const keepFrac = Math.max(0, 1 - arenaFeePct / 100); // winners' share of the pool after the house rake
  // Live bet feed + odds history for the "living market" panels.
  const { events: liveBets } = useLiveActivity({ battleId: battle?.id, limit: 12, pollMs: 5000 });
  const simFeed = useSimFeed();
  // Prefer the real server feed; fall back to the sim feed (offline/dev) so the
  // ticker is alive in both modes.
  const tickerEvents: TickerEvent[] = liveBets.length
    ? liveBets
    : simFeed.filter(e => e.battleId === battle?.id).slice(0, 12)
        .map(e => ({ id: e.id, handle: e.shortWallet, isBot: false, side: e.side, stake: e.amount, at: e.at }));
  useEffect(() => {
    if (battle) recordOdds(battle.id, battle.sideA.pct);
  }, [battle?.id, battle?.sideA.pct, nowMs]);
  // Resolve (and in sim, spawn) the next round once this battle settles, so the
  // page always has a concrete battle to jump to. Self-contained settlement check
  // (must live up here with the other hooks, above the !battle guard).
  const [nextBattleId, setNextBattleId] = useState<string | null>(null);
  useEffect(() => { setNextBattleId(null); }, [battle?.id]); // reset on navigation
  useEffect(() => {
    if (!battle || nextBattleId) return;
    const endsAtMs = battleEndsAtMs(battle.id, battle.endsInMs);
    const isSettled = (!!playerEntry && playerEntry.status !== "open") || endsAtMs - Date.now() <= 0;
    if (!isSettled) return;
    let alive = true;
    findNextBattle(battle.id).then(id => { if (alive) setNextBattleId(id); }).catch(() => {});
    return () => { alive = false; };
  }, [battle?.id, nowMs, nextBattleId, playerEntry?.status]);

  // Fire confetti once when the player's entry on THIS battle settles as a win.
  useEffect(() => {
    if (playerEntry?.status === "won" && celebratedRef.current !== playerEntry.battleId) {
      celebratedRef.current = playerEntry.battleId;
      setShowConfetti(true);
      const t = setTimeout(() => setShowConfetti(false), 4500);
      return () => clearTimeout(t);
    }
  }, [playerEntry?.status, playerEntry?.battleId]);

  // Add more stake to the existing open position (same side).
  async function addToPosition() {
    if (!battle || !playerEntry) return;
    const amount = Math.round(Number(addAmount));
    if (!Number.isFinite(amount) || amount < 1) return;
    const side = playerEntry.side;
    const pct = side === "A" ? battle.sideA.pct : battle.sideB.pct;
    if (isOnline) {
      try {
        await api.predictPlace({ battleId: battle.id, side, stake: amount, lockedPct: pct, idempotencyKey: `predict:${battle.id}:${side}:add:${Date.now()}` });
      } catch (e) { setPredictResult({ ok: false, error: friendlyPlaceError(e) }); return; }
      useMyEntries.getState().increaseStake(battle.id, amount, pct);
      const w = useUIStore.getState().walletAddress;
      if (w) await useCoinStore.getState().refresh(w);
    } else {
      if (useCoinStore.getState().balance < amount) { setPredictResult({ ok: false, error: "Not enough CUTE$ to add to this position." }); return; }
      useCoinStore.getState().spend(amount);
      useMyEntries.getState().increaseStake(battle.id, amount, pct);
    }
    setShowAdd(false);
    setAddAmount("100");
  }

  // Cash out the open position early at its current mark-to-market value (a
  // practice-mode feature — there's no server early-exit endpoint).
  function cashOut() {
    if (!battle || !playerEntry) return;
    const pct = playerEntry.side === "A" ? battle.sideA.pct : battle.sideB.pct;
    const value = positionValue(playerEntry, pct);
    const sold = useMyEntries.getState().sellEntry(battle.id, value);
    if (sold) useCoinStore.getState().earn(value);
  }
  // Real server audit for this battle (official prices, status, audit log).
  // Polls so the panel flips from pending → resolved as the server settles.
  const [serverAudit, setServerAudit] = useState<BattleInstance | null>(null);
  useEffect(() => {
    if (!battleId || !isOnline) { setServerAudit(null); return; }
    let alive = true;
    const pull = () => fetchInstanceAudit(battleId)
      .then(a => { if (alive) setServerAudit(a); })
      .catch(() => { /* keep last */ });
    pull();
    const t = setInterval(pull, 10_000);
    return () => { alive = false; clearInterval(t); };
  }, [battleId]);
  const [realVolume, setRealVolume] = useState<number | null>(null);
  useEffect(() => {
    if (!battle) return;
    let alive = true;
    const refresh = () => {
      getBattleVolume(battle.id, 8_000).then(v => { if (alive) setRealVolume(v); });
    };
    refresh();
    const t = setInterval(refresh, 12_000);
    return () => { alive = false; clearInterval(t); };
  }, [battle?.id]);

  if (!battle) {
    return (
      <div style={{ ...S, padding: "80px 48px", textAlign: "center" }}>
        <h2>Battle not found</h2>
        <Link to="/crypto">← Back to arena</Link>
      </div>
    );
  }

  const { sideA, sideB } = battle;
  // Server truth first; the mock library only backs the offline/dev battles.
  const instanceAudit = serverAudit ?? MOCK_INSTANCES[battle.id] ?? null;
  const primaryAsset = battle.assets[0];
  const color = ASSET_COLORS[primaryAsset] ?? "#f472b6";
  const meta = ASSET_META[primaryAsset];

  const endsAt = battleEndsAtMs(battle.id, battle.endsInMs);
  const playerSettled = playerEntry && playerEntry.status !== "open";
  const remainingMs = playerSettled ? 0 : Math.max(0, endsAt - nowMs);

  function fmtTime(ms: number) {
    if (ms <= 0) return "Resolving…";
    const s = Math.floor(ms / 1000);
    const m = Math.floor(s / 60);
    const h = Math.floor(m / 60);
    if (h < 1) return `${m}m ${String(s % 60).padStart(2, "0")}s`;
    return `${h}h ${String(m % 60).padStart(2, "0")}m`;
  }

  // Duration parser (shared by the title-window display + entry cutoff calc).
  function parseDur(label?: string): number {
    if (!label) return 60 * 60 * 1000;
    const m = /^(\d+)(m|h)$/.exec(label.trim());
    if (!m) return 60 * 60 * 1000;
    return Number(m[1]) * (m[2] === "h" ? 3_600_000 : 60_000);
  }

  // Format the battle's real window in the player's local timezone.
  // E.g. "Jun 2, 8:30 → 10:30 PM BST" or "Jun 2, 8:30–8:45 PM BST" for short windows.
  function fmtWindow(startMs: number, endMs: number): string {
    const start = new Date(startMs), end = new Date(endMs);
    const sameDay = start.toDateString() === end.toDateString();
    const datePart = start.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    const tPart = (d: Date) => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    const tz = new Intl.DateTimeFormat(undefined, { timeZoneName: "short" }).formatToParts(end).find(p => p.type === "timeZoneName")?.value ?? "";
    return sameDay
      ? `${datePart}, ${tPart(start)} → ${tPart(end)} ${tz}`
      : `${datePart} ${tPart(start)} → ${end.toLocaleDateString(undefined, { month: "short", day: "numeric" })} ${tPart(end)} ${tz}`;
  }

  // Entry cutoff: the last 30 seconds of the window are locked for new bets.
  // Mirrors the server's entry_cutoff_seconds setting and protects against
  // late-window front-running once the outcome is essentially knowable.
  const ENTRY_CUTOFF_MS = 30_000;
  const entryClosed = remainingMs > 0 && remainingMs <= ENTRY_CUTOFF_MS;

  return (
    <div style={{ ...S, background: "#f8f9fa", minHeight: "100vh" }}>
      {showConfetti && <Confetti />}
      {/* Breadcrumb */}
      <div style={{ background: "#fff", borderBottom: "1px solid #f0f0f0", padding: "12px 48px" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", display: "flex", gap: 8, fontSize: 13, color: "#888", fontWeight: 600 }}>
          <Link to="/crypto" style={{ color: "#888", textDecoration: "none" }}>Crypto Arena</Link>
          <span>/</span>
          {meta && <Link to={`/crypto/${primaryAsset.toLowerCase()}`} style={{ color: "#888", textDecoration: "none" }}>{meta.name}</Link>}
          <span>/</span>
          <span style={{ color: "#111" }}>{battle.title}</span>
        </div>
      </div>

      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "32px 48px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: 32, alignItems: "start" }}>

          {/* Left: battle info */}
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {/* Title block */}
            <div style={{ background: "#fff", borderRadius: 20, padding: "28px", border: "1.5px solid #f0f0f0" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                {battle.assets.map(a => (
                  <span key={a} style={{ fontSize: 12, fontWeight: 700, padding: "4px 10px", borderRadius: 100, background: ASSET_COLORS[a] + "20", color: ASSET_COLORS[a] }}>{a}</span>
                ))}
                <StatusPill status={battle.status} live={remainingMs > 0} />
                {/* Live countdown chip — the green dot and the clock both pulse
                    so peripheral vision can tell the page is fresh. Stops once
                    the battle has ended. */}
                <span style={{
                  marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 6,
                  fontSize: 13, fontWeight: 700, color: remainingMs > 0 ? "#16a34a" : "#888",
                  fontVariantNumeric: "tabular-nums",
                }}>
                  <span style={{
                    width: 8, height: 8, borderRadius: 99,
                    background: remainingMs > 0 ? "#22c55e" : "#9ca3af",
                    animation: remainingMs > 0 ? "fini-pulse 1.4s ease-in-out infinite" : undefined,
                  }} />
                  ⏱ {fmtTime(remainingMs)}
                  <style>{`@keyframes fini-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }`}</style>
                </span>
              </div>
              <h1 style={{ fontSize: 24, fontWeight: 900, color: "#111", margin: "0 0 4px" }}>{battle.title}</h1>
              {/* Real round window in the player's local time + a picker for
                  past resolved rounds of the same template (archive). */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 10, flexWrap: "wrap" }}>
                <div style={{ fontSize: 12, color: "#888", fontWeight: 600 }}>
                  {fmtWindow(endsAt - parseDur(battle.durationLabel), endsAt)}
                </div>
                <PastResolutions currentBattleId={battle.id} />
              </div>
              <p style={{ fontSize: 16, color: "#555", fontWeight: 600, margin: "0 0 12px", lineHeight: 1.5 }}>{battle.question}</p>
              {/* Stated resolution rule — the contract, up front */}
              <div style={{ display: "flex", gap: 8, alignItems: "flex-start", background: "#f8fafc", border: "1px solid #e8edf2", borderRadius: 10, padding: "10px 12px" }}>
                <span style={{ fontSize: 13 }}>⚖️</span>
                <span style={{ fontSize: 12, color: "#475569", fontWeight: 600, lineHeight: 1.5 }}>
                  {resolutionRule(battle)}
                </span>
              </div>
            </div>

            {/* Winner declaration + next-round CTA — Polymarket-style continuity.
                Renders only when the battle has settled (timer hit zero).
                When the server audit is in manual_review / pending / voided,
                WinnerBanner suppresses itself so the Resolution Audit panel
                below speaks authoritatively (no contradictory headlines). */}
            {remainingMs <= 0 && (
              <WinnerBanner
                battle={battle}
                userBetSide={playerEntry?.side ?? (predictResult && predictResult.ok ? predictResult.side : null)}
                userPayout={playerEntry?.result?.payout ?? null}
                resolutionStatus={instanceAudit?.resolutionStatus ?? null}
              />
            )}

            {/* Void / under-review banner — fills the slot WinnerBanner suppresses,
                so a void/hold reads as "fair + your money is safe", never a bad call. */}
            {remainingMs <= 0 && instanceAudit?.resolutionStatus === "voided" && (
              <div style={{ background: "linear-gradient(135deg,#f8fafc,#eef2f7)", border: "2px solid #94a3b8", borderRadius: 24, padding: "22px 28px", fontFamily: "'Nunito', system-ui, sans-serif" }}>
                <div style={{ fontSize: 20, fontWeight: 900, color: "#475569" }}>↩️ Round voided — everyone refunded</div>
                <div style={{ fontSize: 14, color: "#64748b", fontWeight: 600, marginTop: 6, lineHeight: 1.5 }}>
                  The price feeds disagreed at close, so this round couldn't be settled fairly — it was voided and <b>every stake was returned in full</b>. This isn't a loss or a bad call; nobody won or lost.
                  {playerEntry && <> Your <b>{playerEntry.stake.toLocaleString()} CUTE$</b> is back in your wallet.</>}
                </div>
              </div>
            )}
            {remainingMs <= 0 && instanceAudit?.resolutionStatus === "manual_review" && (
              <div style={{ background: "linear-gradient(135deg,#fffbeb,#fef3c7)", border: "2px solid #f59e0b", borderRadius: 24, padding: "22px 28px", fontFamily: "'Nunito', system-ui, sans-serif" }}>
                <div style={{ fontSize: 20, fontWeight: 900, color: "#b45309" }}>⚖️ Under review — your stake is safe</div>
                <div style={{ fontSize: 14, color: "#92400e", fontWeight: 600, marginTop: 6, lineHeight: 1.5 }}>
                  The price feeds disagreed at close, so an operator is confirming the result against the official sources before any payout. Nothing's lost — you'll be <b>paid if you won, or fully refunded if it voids</b>, shortly.
                </div>
              </div>
            )}

            {/* Hero battle arena — shows two Finis facing off, expands after a
                prediction is placed. Progress bar tracks time to resolution.
                Sits above Battle Momentum so the graphic leads the page. */}
            <BattleArenaHero
              battle={battle}
              endsAt={endsAt}
              remainingMs={remainingMs}
              sideALabel={sideA.label}
              sideBLabel={sideB.label}
              sideAPct={sideA.pct}
              sideBPct={sideB.pct}
              color={color}
              userBet={playerEntry ? { side: playerEntry.side, stake: playerEntry.stake } : (predictResult && predictResult.ok ? predictResult : null)}
              resolutionStatus={instanceAudit?.resolutionStatus ?? null}
            />

            {/* Live market data — % since open + price graph (Up/Down + Outperform only) */}
            {(battle.type === "updown" || battle.type === "outperform") && (
              <LiveMarketCard
                battleId={battle.id}
                assets={battle.assets}
                colors={ASSET_COLORS}
                durationLabel={battle.durationLabel}
              />
            )}

            {/* Probability panel */}
            <div style={{ background: "#fff", borderRadius: 20, padding: "24px", border: "1.5px solid #f0f0f0" }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#aaa", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 16 }}>Battle Momentum</div>
              {/* Live odds — animated numbers that flash as the crowd moves */}
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 20, fontWeight: 900, marginBottom: 12 }}>
                <span style={{ color: "#16a34a" }}>{sideA.label} <FlashNum value={sideA.pct} format={n => `${n}%`} style={{ color: "#16a34a" }} /></span>
                <span style={{ color: "#dc2626" }}>{sideB.label} <FlashNum value={sideB.pct} format={n => `${n}%`} style={{ color: "#dc2626" }} /></span>
              </div>
              {/* The signature: crowd-probability line snaking over time */}
              <div style={{ marginBottom: 16 }}>
                <OddsLineGraph series={oddsSeries(battle.id)} label={sideA.label} />
              </div>
              {/* Pool depth — how much CUTE$ sits on each side */}
              <div style={{ marginBottom: 16 }}>
                <PoolDepth sideALabel={sideA.label} sideBLabel={sideB.label} pctA={sideA.pct} volume={realVolume ?? battle.volumeK * 1000} feePct={arenaFeePct} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginTop: 8 }}>
                <StatBox
                  label="Volume"
                  value={realVolume != null
                    ? realVolume >= 1000 ? `${Math.round(realVolume / 1000)}K` : `${realVolume}`
                    : "—"}
                  sub="CUTE$ wagered"
                />
                <StatBox
                  label="Time Left"
                  value={
                    remainingMs > 0 ? fmtTime(remainingMs)
                      : instanceAudit?.resolutionStatus === "manual_review" ? "Hold"
                      : instanceAudit?.resolutionStatus === "voided" ? "Voided"
                      : "Settled"
                  }
                  sub={
                    remainingMs > 0 ? "until resolution"
                      : instanceAudit?.resolutionStatus === "manual_review" ? "awaiting oracle"
                      : "this round"
                  }
                />
                <StatBox label="Arena Mood" value={battle.volumeK > 100 ? "Volatile" : "Calm"} sub="intensity" />
              </div>
            </div>

            {/* Live predictions ticker — new bets slide in as they land */}
            <div style={{ background: "#fff", borderRadius: 20, padding: "24px", border: "1.5px solid #f0f0f0" }}>
              <LiveBetTicker events={tickerEvents} sideALabel={sideA.label} sideBLabel={sideB.label} />
            </div>

            {/* Battle log — real, auditable activity */}
            <BattleLog battle={battle} />


            {/* Rules */}
            <div style={{ background: "#fff", borderRadius: 20, padding: "24px", border: "1.5px solid #f0f0f0" }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#aaa", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 12 }}>Battle Rules</div>
              <div style={{ fontSize: 13, color: "#555", lineHeight: 1.7, fontWeight: 500 }}>
                <b>Price source.</b> Every price is the median of three feeds — CoinGecko, Coinbase, and Binance — so no single source can skew a result.<br />
                <b>Winner.</b> Decided purely by the price move over the window (see the rule at the top of this page). If the feeds disagree or fail at close, the battle is voided and every stake is refunded — never guessed.<br />
                <b>Payout.</b> The house keeps a {arenaFeePct}% fee; winners split the rest of the pool in proportion to their stake — so backing the underdog pays more and the favourite pays less. The "Est. payout" is shown after the fee and finalises from the pool when the battle closes.<br />
                {!isOnline && <><b>Sell anytime.</b> You can cash out a position before the battle ends at its current market value, to lock in a gain or cut a loss.<br /></>}
                <b>Play-money beta.</b> CUTE$ is an in-game currency with no real-world value. Prices may be delayed; this is a game, not a trading tool.
              </div>
            </div>

            {/* Resolution audit panel — always visible, content depends on status */}
            {(() => {
              const instance = instanceAudit;
              if (!instance) return null;
              return (
                <div style={{ background: "#fff", borderRadius: 20, padding: "24px", border: "1.5px solid #f0f0f0" }}>
                  <ResolutionAuditPanel instance={instance} />
                </div>
              );
            })()}
          </div>

          {/* Right: predict panel */}
          <div style={{ position: "sticky", top: 80 }}>
            <div style={{ background: "#fff", borderRadius: 20, padding: "24px", border: "1.5px solid #f0f0f0", display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: "#111" }}>Place your prediction</div>
                <BalanceDisplay />
              </div>

              {/* Side selector */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <SideBtn label={sideA.label} pct={sideA.pct} side="A" selected={selectedSide === "A"} color="#16a34a" bg="#dcfce7" onSelect={() => setSelectedSide("A")} />
                <SideBtn label={sideB.label} pct={sideB.pct} side="B" selected={selectedSide === "B"} color="#dc2626" bg="#fee2e2" onSelect={() => setSelectedSide("B")} />
              </div>

              {/* Amount block — big-number display + additive chips. Chips
                  ADD to the current stake rather than replacing it, so the
                  player can build up a position quickly ("+50 +50 +100" =
                  200) without retyping. Reset is one tap. */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 4 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#aaa" }}>Amount</div>
                  <button
                    onClick={() => setStake("0")}
                    style={{
                      background: "transparent", border: "none", cursor: "pointer",
                      fontSize: 10, fontWeight: 700, color: "#bbb",
                      textTransform: "uppercase", letterSpacing: 0.5,
                    }}
                  >Reset</button>
                </div>
                {/* Big number — editable directly */}
                <input
                  type="number"
                  value={stake}
                  onChange={e => setStake(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px 0",
                    border: "none",
                    fontSize: 38, fontWeight: 900, color: "#111",
                    fontVariantNumeric: "tabular-nums",
                    background: "transparent",
                    outline: "none",
                    fontFamily: "'Nunito', system-ui, sans-serif",
                  }}
                />
                {/* Additive chips */}
                <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                  {[10, 50, 100, 250].map(v => (
                    <button
                      key={v}
                      onClick={() => setStake(String((Math.round(Number(stake)) || 0) + v))}
                      style={{
                        flex: 1, padding: "8px 0", borderRadius: 10,
                        border: "1.5px solid #e5e7eb", background: "#fff",
                        fontSize: 12, fontWeight: 800, color: "#111",
                        cursor: "pointer",
                      }}
                    >+{v}</button>
                  ))}
                </div>
              </div>

              {/* To-win prominence — the reward is the focus, not the fee */}
              <div style={{
                background: selectedSide ? "#f0fdf4" : "#fafafa",
                border: `1.5px solid ${selectedSide ? "#bbf7d0" : "#f0f0f0"}`,
                borderRadius: 14, padding: "14px 16px",
                display: "flex", justifyContent: "space-between", alignItems: "center",
              }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "#666", textTransform: "uppercase", letterSpacing: 0.5 }}>
                    Est. payout
                  </div>
                  <div style={{ fontSize: 10, color: "#999", marginTop: 2, fontWeight: 700 }}>
                    {selectedSide
                      ? `est. after ${arenaFeePct}% house fee · final depends on the pool at close`
                      : "Pick a side to see your payout"}
                  </div>
                </div>
                <div style={{
                  fontSize: 28, fontWeight: 900,
                  color: selectedSide ? "#16a34a" : "#bbb",
                  fontVariantNumeric: "tabular-nums",
                }}>
                  {selectedSide
                    ? Math.round(Number(stake) * (selectedSide === "A" ? 100 / sideA.pct : 100 / sideB.pct) * keepFrac).toLocaleString()
                    : "—"}
                  <span style={{ fontSize: 13, opacity: 0.7, marginLeft: 4 }}>CUTE$</span>
                </div>
              </div>

              {/* CTA */}
              {walletAddress ? (() => {
                // Show the player's position prominently when they have one on
                // this battle. Driven by the PERSISTED entry, so it's obvious
                // even after a reload — not just this session's predictResult.
                const myEntry = playerEntry;

                // ── Open position: big "you're in" card + add / cash out ──────
                if (myEntry && myEntry.status === "open") {
                  const side = myEntry.side;
                  const sideLabel = side === "A" ? sideA.label : sideB.label;
                  const sideColor = side === "A" ? "#16a34a" : "#dc2626";
                  const curPct = side === "A" ? sideA.pct : sideB.pct;
                  const toWin = Math.round(myEntry.stake * 100 / (myEntry.entryPct || 50) * keepFrac);
                  const value = positionValue(myEntry, curPct);
                  const delta = value - myEntry.stake;
                  return (
                    <div>
                      <div style={{ background: "linear-gradient(135deg, #f0fdf4, #dcfce7)", border: "2px solid #16a34a", borderRadius: 16, padding: "16px 18px" }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                          <div style={{ fontSize: 13, fontWeight: 900, color: "#15803d", textTransform: "uppercase", letterSpacing: 0.6 }}>✓ You're in this battle</div>
                          <span style={{ fontSize: 11, fontWeight: 800, color: "#15803d", background: "#bbf7d0", padding: "3px 10px", borderRadius: 100 }}>● Open</span>
                        </div>
                        <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 12 }}>
                          <span style={{ fontSize: 28, fontWeight: 900, color: "#111" }}>{myEntry.stake.toLocaleString()}</span>
                          <span style={{ fontSize: 13, fontWeight: 700, color: "#854d0e" }}>CUTE$ on</span>
                          <span style={{ fontSize: 16, fontWeight: 900, color: sideColor }}>{sideLabel}</span>
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                          <PosStat label="Current value" value={`${value.toLocaleString()}`} sub={`${delta >= 0 ? "+" : ""}${delta.toLocaleString()} CUTE$`} subColor={delta > 0 ? "#16a34a" : delta < 0 ? "#dc2626" : "#888"} />
                          <PosStat label="To win" value={toWin.toLocaleString()} sub={`@ ${Math.round(myEntry.entryPct)}¢ entry`} subColor="#888" />
                        </div>
                      </div>

                      {/* Add to position */}
                      {!showAdd ? (
                        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                          <button onClick={() => setShowAdd(true)} disabled={entryClosed} style={{
                            flex: 1, padding: "12px 0", borderRadius: 100, border: "none",
                            background: entryClosed ? "#e5e7eb" : "#f472b6", color: entryClosed ? "#aaa" : "#fff",
                            fontSize: 14, fontWeight: 800, cursor: entryClosed ? "not-allowed" : "pointer",
                          }}>➕ Add to position</button>
                          {!isOnline && (
                            <button onClick={cashOut} style={{
                              flex: 1, padding: "12px 0", borderRadius: 100,
                              border: "1.5px solid #16a34a", background: "#fff", color: "#15803d",
                              fontSize: 14, fontWeight: 800, cursor: "pointer",
                            }}>💸 Cash out {value.toLocaleString()}</button>
                          )}
                        </div>
                      ) : (
                        <div style={{ marginTop: 10, padding: "14px", border: "1.5px solid #f0f0f0", borderRadius: 14 }}>
                          <div style={{ fontSize: 12, fontWeight: 800, color: "#666", marginBottom: 8 }}>Add more to {sideLabel}</div>
                          <input type="number" value={addAmount} onChange={e => setAddAmount(e.target.value)} style={{ width: "100%", padding: "8px 0", border: "none", fontSize: 30, fontWeight: 900, color: "#111", background: "transparent", outline: "none", fontFamily: "'Nunito', system-ui, sans-serif" }} />
                          <div style={{ display: "flex", gap: 6, marginTop: 4, marginBottom: 12 }}>
                            {[10, 50, 100, 250].map(v => (
                              <button key={v} onClick={() => setAddAmount(String((Math.round(Number(addAmount)) || 0) + v))} style={{ flex: 1, padding: "6px 0", borderRadius: 8, border: "1.5px solid #e5e7eb", background: "#fff", fontSize: 12, fontWeight: 800, color: "#111", cursor: "pointer" }}>+{v}</button>
                            ))}
                          </div>
                          <div style={{ display: "flex", gap: 8 }}>
                            <button onClick={() => { setShowAdd(false); setAddAmount("100"); }} style={{ flex: 1, padding: "10px 0", borderRadius: 100, border: "1.5px solid #e5e7eb", background: "#fff", color: "#666", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Cancel</button>
                            <button onClick={addToPosition} disabled={entryClosed} style={{ flex: 2, padding: "10px 0", borderRadius: 100, border: "none", background: "#f472b6", color: "#fff", fontSize: 14, fontWeight: 800, cursor: "pointer" }}>Add {Math.round(Number(addAmount)) || 0} CUTE$</button>
                          </div>
                        </div>
                      )}
                      {predictResult && !predictResult.ok && (
                        <div style={{ marginTop: 10, padding: "10px 14px", borderRadius: 10, background: "#fee2e2", border: "1.5px solid #fca5a5", fontSize: 12, color: "#dc2626", fontWeight: 700 }}>{predictResult.error}</div>
                      )}
                      <Link to="/crypto" style={{ display: "block", marginTop: 10, padding: "10px 14px", borderRadius: 100, border: "1.5px solid #e5e7eb", background: "#fff", color: "#666", fontWeight: 700, fontSize: 13, textAlign: "center", textDecoration: "none" }}>← Find another battle</Link>
                    </div>
                  );
                }

                // ── Settled position: outcome + wallet credit, loud and clear ──
                if (myEntry && myEntry.status !== "open") {
                  const won = myEntry.status === "won";
                  const sold = myEntry.status === "sold";
                  const voided = myEntry.status === "voided";
                  const payout = myEntry.result?.payout ?? 0;
                  const net = myEntry.result?.netProfit ?? 0;
                  const bg = won ? "linear-gradient(135deg, #f0fdf4, #dcfce7)" : voided || sold ? "linear-gradient(135deg, #f8fafc, #eef2f7)" : "linear-gradient(135deg, #fef2f2, #fee2e2)";
                  const bd = won ? "#16a34a" : voided || sold ? "#94a3b8" : "#dc2626";
                  return (
                    <div>
                      <div style={{ background: bg, border: `2px solid ${bd}`, borderRadius: 16, padding: "18px 20px", textAlign: "center" }}>
                        <div style={{ fontSize: 32, marginBottom: 4 }}>{won ? "🎉" : sold ? "💸" : voided ? "↩️" : "💀"}</div>
                        <div style={{ fontSize: 18, fontWeight: 900, color: bd }}>
                          {won ? "You won!" : sold ? "Cashed out" : voided ? "Refunded" : "You lost this one"}
                        </div>
                        {(won || sold || voided) && (
                          <div style={{ marginTop: 10, background: "rgba(255,255,255,0.7)", borderRadius: 12, padding: "10px 14px" }}>
                            <div style={{ fontSize: 11, fontWeight: 800, color: "#15803d", textTransform: "uppercase", letterSpacing: 0.5 }}>💰 Paid to your wallet</div>
                            <div style={{ fontSize: 24, fontWeight: 900, color: "#16a34a" }}>+{(sold ? payout : payout).toLocaleString()} <span style={{ fontSize: 13, color: "#854d0e" }}>CUTE$</span></div>
                            {won && <div style={{ fontSize: 12, color: "#666", fontWeight: 700, marginTop: 2 }}>net +{net.toLocaleString()} on a {myEntry.stake.toLocaleString()} stake</div>}
                            <div style={{ fontSize: 12, color: "#888", fontWeight: 700, marginTop: 4 }}>Balance now {walletBalance.toLocaleString()} CUTE$</div>
                          </div>
                        )}
                        {myEntry.status === "lost" && (
                          <div style={{ fontSize: 13, color: "#666", fontWeight: 600, marginTop: 8 }}>Staked {myEntry.stake.toLocaleString()} CUTE$ on {myEntry.sideLabel}. Better luck next round.</div>
                        )}
                      </div>
                      <Link to={nextBattleId ? `/battle/${nextBattleId}` : "/crypto"} style={{ display: "block", marginTop: 10, padding: "12px 14px", borderRadius: 100, background: "linear-gradient(135deg, #f472b6, #ec4899)", color: "#fff", fontWeight: 900, fontSize: 15, textAlign: "center", textDecoration: "none" }}>
                        {nextBattleId ? "▶ Go to the next round →" : "Find your next battle →"}
                      </Link>
                    </div>
                  );
                }
                return (
                  <>
                    {/* Entry cutoff banner — explains the locked state */}
                    {entryClosed && (
                      <div style={{
                        marginBottom: 10, padding: "10px 14px", borderRadius: 10,
                        background: "#fef3c7", border: "1.5px solid #fbbf24",
                        fontSize: 12, color: "#854d0e", fontWeight: 700,
                        textAlign: "center",
                      }}>
                        🔒 Entries closed — final 30 seconds. Watch the resolution come in.
                      </div>
                    )}
                    <button
                      onClick={placePrediction}
                      disabled={!selectedSide || predicting || entryClosed}
                      style={{
                        width: "100%", padding: "14px 0", borderRadius: 100, border: "none",
                        fontSize: 15, fontWeight: 800,
                        cursor: (!selectedSide || predicting || entryClosed) ? "not-allowed" : "pointer",
                        background: entryClosed ? "#fcd34d"
                          : (!selectedSide || predicting) ? "#e5e7eb"
                          : "#f472b6",
                        color: entryClosed ? "#854d0e"
                          : (!selectedSide || predicting) ? "#aaa"
                          : "#fff",
                        transition: "all 0.15s",
                      }}
                    >
                      {entryClosed ? "🔒 Entries closed"
                        : predicting ? "Placing prediction…"
                        : selectedSide ? `Predict ${selectedSide === "A" ? sideA.label : sideB.label} →`
                        : "Select a side"}
                    </button>
                    {predictResult && !predictResult.ok && (
                      <div style={{ marginTop: 10, padding: "10px 14px", borderRadius: 10, background: "#fee2e2", border: "1.5px solid #fca5a5", fontSize: 12, color: "#dc2626", fontWeight: 700 }}>
                        {predictResult.error}
                      </div>
                    )}
                  </>
                );
              })() : (
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 13, color: "#888", marginBottom: 10, fontWeight: 600 }}>Connect wallet to predict</div>
                  <button onClick={() => openConnectModal?.()} style={{
                    width: "100%", padding: "14px 0", borderRadius: 100, border: "none",
                    fontSize: 15, fontWeight: 800, cursor: "pointer",
                    background: "#f472b6", color: "#fff",
                  }}>
                    Connect Wallet
                  </button>
                </div>
              )}

              <div style={{ fontSize: 11, color: "#bbb", textAlign: "center", lineHeight: 1.5 }}>
                CUTE$ is a non-transferable in-game currency. No real-world value.
              </div>
            </div>

            {/* Related markets — one-click hop to equivalent or adjacent rounds. */}
            <div style={{ marginTop: 16 }}>
              <RelatedMarkets currentBattleId={battle.id} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function PosStat({ label, value, sub, subColor }: { label: string; value: string; sub: string; subColor: string }) {
  return (
    <div style={{ background: "rgba(255,255,255,0.7)", borderRadius: 10, padding: "8px 10px" }}>
      <div style={{ fontSize: 9, fontWeight: 800, color: "#888", textTransform: "uppercase", letterSpacing: 0.5 }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 900, color: "#111", marginTop: 1 }}>{value} <span style={{ fontSize: 10, color: "#854d0e" }}>CUTE$</span></div>
      <div style={{ fontSize: 11, fontWeight: 700, color: subColor }}>{sub}</div>
    </div>
  );
}

function StatusPill({ status, live }: { status: string; live?: boolean }) {
  // When `live` is true and the status is "live", render with an animated
  // green dot so peripheral vision can tell the page is fresh.
  if (status === "live" && live) {
    return (
      <span style={{
        display: "inline-flex", alignItems: "center", gap: 6,
        fontSize: 12, fontWeight: 700, padding: "4px 10px", borderRadius: 100,
        background: "#dcfce7", color: "#15803d",
      }}>
        <span style={{
          width: 7, height: 7, borderRadius: 99, background: "#22c55e",
          animation: "fini-pulse 1.4s ease-in-out infinite",
        }} />
        Live
      </span>
    );
  }
  const styles: Record<string, { bg: string; color: string; label: string }> = {
    live: { bg: "#dcfce7", color: "#15803d", label: "🟢 Live" },
    upcoming: { bg: "#dbeafe", color: "#1d4ed8", label: "🔵 Upcoming" },
    resolving: { bg: "#f3e8ff", color: "#7c3aed", label: "🟣 Resolving" },
    resolved: { bg: "#f3f4f6", color: "#6b7280", label: "⚫ Resolved" },
  };
  const s = styles[status] ?? styles.resolved;
  return <span style={{ fontSize: 12, fontWeight: 700, padding: "4px 10px", borderRadius: 100, background: s.bg, color: s.color }}>{s.label}</span>;
}

function StatBox({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div style={{ textAlign: "center", padding: "12px", borderRadius: 12, background: "#f9fafb" }}>
      <div style={{ fontSize: 10, color: "#aaa", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 900, color: "#111" }}>{value}</div>
      <div style={{ fontSize: 10, color: "#aaa", fontWeight: 600 }}>{sub}</div>
    </div>
  );
}

function SideBtn({ label, pct, selected, color, bg, onSelect }: {
  label: string; pct: number; side: string; selected: boolean; color: string; bg: string; onSelect: () => void;
}) {
  // pct is the implied probability — equivalent to a share price in cents
  // out of 100. A 54% side costs ~54¢ per CUTE$ of potential payout.
  return (
    <button onClick={onSelect} style={{
      padding: "16px 10px", borderRadius: 14,
      border: selected ? `2.5px solid ${color}` : "2px solid #e5e7eb",
      background: selected ? bg : "#fff", cursor: "pointer", transition: "all 0.12s",
      display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
    }}>
      <span style={{ fontSize: 18, fontWeight: 900, color: selected ? color : "#111" }}>
        {label} <span style={{ fontVariantNumeric: "tabular-nums", opacity: 0.85 }}>{pct}¢</span>
      </span>
      <span style={{ fontSize: 10, fontWeight: 700, color: selected ? color : "#888", textTransform: "uppercase", letterSpacing: 0.4 }}>
        {selected ? "your pick" : "tap to pick"}
      </span>
    </button>
  );
}

function BalanceDisplay() {
  const balance = useCoinStore(s => s.balance);
  return (
    <div style={{
      display: "inline-flex", alignItems: "center", gap: 5,
      padding: "5px 11px", borderRadius: 100,
      background: "linear-gradient(135deg, #fef3c7, #fde68a)",
      border: "1.5px solid #fbbf24",
      color: "#854d0e", fontWeight: 800, fontSize: 12,
    }}>
      <span style={{ fontSize: 13 }}>🪙</span>
      <span>{fmtCoin(balance, { compact: true })}</span>
      <span style={{ fontSize: 10, opacity: 0.75 }}>CUTE$</span>
    </div>
  );
}

/**
 * Hero battle arena — two Finis facing off with a time-remaining progress bar.
 * Expands to a large dramatic scene when the user has placed a prediction.
 *
 * The placeholder image lives at /public/battle-placeholder.png — Ed dropped
 * the reference there. (Two cute Finis sketched facing each other.)
 */
function BattleArenaHero({
  battle, endsAt, remainingMs, sideALabel, sideBLabel, sideAPct, sideBPct, color, userBet, resolutionStatus,
}: {
  battle: { id: string; endsInMs: number; assets: string[]; familyA?: string; familyB?: string; durationLabel?: string };
  endsAt: number;        // shared anchored end time (single source of truth)
  remainingMs: number;   // shared live remaining ms (ticks from parent)
  sideALabel: string; sideBLabel: string;
  sideAPct: number; sideBPct: number;
  color: string;
  userBet: { side: "A" | "B"; stake: number } | null;
  /** Server resolution status, so the footer can show the right state when
   *  the timer is at 0 (Settled vs Awaiting Oracle vs Voided). */
  resolutionStatus?: "open" | "pending" | "locked" | "resolving" | "manual_review" | "voided" | "resolved" | null;
}) {
  function parseDurationLabel(label?: string): number {
    if (!label) return battle.endsInMs;
    const m = /^(\d+)(m|h)$/.exec(label.trim());
    if (!m) return battle.endsInMs;
    const n = Number(m[1]);
    return m[2] === "h" ? n * 60 * 60 * 1000 : n * 60 * 1000;
  }
  const totalDuration = parseDurationLabel(battle.durationLabel);
  // Use the SHARED timing from the parent so every clock on the page agrees.
  const remaining = remainingMs;
  const startAt = endsAt - totalDuration;
  const elapsedPct = totalDuration > 0
    ? Math.min(100, Math.max(0, ((Date.now() - startAt) / totalDuration) * 100))
    : 0;

  function fmt(ms: number) {
    if (ms <= 0) return "Resolving…";
    const s = Math.floor(ms / 1000);
    const m = Math.floor(s / 60);
    const h = Math.floor(m / 60);
    if (h > 0) return `${h}h ${m % 60}m`;
    if (m > 0) return `${m}m ${s % 60}s`;
    return `${s}s`;
  }

  const placed = !!userBet;
  // The 3D duel is the centrepiece — give it room so the full Finis show
  // (a short hero made a wide-letterbox canvas that cropped them at the waist).
  const minH = placed ? 620 : 460;

  // Read the live entry status from store — so the hero footer flips from
  // "Awaiting price oracle" to "🎉 Won" / "💀 Lost" / "↩️ Voided" / "💸 Sold"
  // the moment useBattleResolver settles it. Without this the UI stayed
  // stuck on "Awaiting price oracle" forever.
  const entry = useMyEntries(s => s.entries.find(e => e.battleId === battle.id));
  const settled = entry && entry.status !== "open" ? entry : null;

  return (
    <div style={{
      position: "relative",
      background: `linear-gradient(135deg, ${color}10, ${color}03)`,
      borderRadius: 24,
      border: `1.5px solid ${color}30`,
      overflow: "hidden",
      minHeight: minH,
      transition: "min-height 0.4s ease",
    }}>
      {/* 3D duel — one Fini per competing coin (random family member): they
          walk in, bow, then emote how their coin is doing in this battle.
          Error boundary falls back to the placeholder art if WebGL fails. */}
      <ArenaErrorBoundary fallback={
        <img src="/battle-placeholder.png" alt="" onError={e => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", objectPosition: "center 60%", opacity: placed ? 1 : 0.55, pointerEvents: "none" }} />
      }>
        <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          <Suspense fallback={null}>
            <CryptoArenaBattle3D
              battleId={battle.id}
              familyA={battle.familyA ?? battle.assets[0] ?? "BTC"}
              familyB={battle.familyB ?? battle.assets[1]}
              sideAPct={sideAPct}
              sideBPct={sideBPct}
              resolved={remaining <= 0 || resolutionStatus === "resolved" || resolutionStatus === "voided"}
            />
          </Suspense>
        </div>
      </ArenaErrorBoundary>

      {/* Top overlay — side labels + percentages */}
      <div style={{
        position: "absolute", top: 0, left: 0, right: 0,
        display: "flex", justifyContent: "space-between", alignItems: "flex-start",
        padding: "20px 28px", zIndex: 2,
      }}>
        <div style={{ textAlign: "left", background: "rgba(255,255,255,0.85)", backdropFilter: "blur(8px)", padding: "10px 16px", borderRadius: 14, border: userBet?.side === "A" ? "2.5px solid #16a34a" : "1px solid #e5e7eb" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: 0.5 }}>{battle.familyA ?? "Side A"}</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: "#16a34a" }}>{sideAPct}%</div>
          <div style={{ fontSize: 13, fontWeight: 800, color: "#16a34a" }}>{sideALabel}</div>
          {userBet?.side === "A" && <div style={{ fontSize: 10, fontWeight: 800, color: "#16a34a", marginTop: 3 }}>★ YOUR PICK</div>}
        </div>
        <div style={{ textAlign: "right", background: "rgba(255,255,255,0.85)", backdropFilter: "blur(8px)", padding: "10px 16px", borderRadius: 14, border: userBet?.side === "B" ? "2.5px solid #dc2626" : "1px solid #e5e7eb" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: 0.5 }}>{battle.familyB ?? "Side B"}</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: "#dc2626" }}>{sideBPct}%</div>
          <div style={{ fontSize: 13, fontWeight: 800, color: "#dc2626" }}>{sideBLabel}</div>
          {userBet?.side === "B" && <div style={{ fontSize: 10, fontWeight: 800, color: "#dc2626", marginTop: 3 }}>★ YOUR PICK</div>}
        </div>
      </div>

      {/* Bottom overlay — time-remaining progress bar */}
      <div style={{
        position: "absolute", bottom: 0, left: 0, right: 0, zIndex: 2,
        background: "rgba(255,255,255,0.92)", backdropFilter: "blur(10px)",
        padding: "18px 28px", borderTop: "1.5px solid #f0f0f0",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 800, color: "#888", textTransform: "uppercase", letterSpacing: 0.5 }}>Resolution in</div>
            <div style={{ fontSize: 20, fontWeight: 900, color: "#111", fontFamily: "monospace", fontVariantNumeric: "tabular-nums" }}>{fmt(remaining)}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 10, fontWeight: 800, color: "#888", textTransform: "uppercase", letterSpacing: 0.5 }}>Status</div>
            <div style={{
              fontSize: 13, fontWeight: 800,
              color: settled?.status === "won" ? "#16a34a"
                : settled?.status === "lost" ? "#dc2626"
                : settled?.status === "voided" || settled?.status === "sold" ? "#a855f7"
                : remaining > 0 ? "#16a34a" : "#a855f7",
            }}>
              {settled?.status === "won" ? `🎉 You won — payout ${settled.result?.payout?.toLocaleString() ?? 0} CUTE$`
                : settled?.status === "lost" ? `💀 Lost ${settled.stake} CUTE$`
                : settled?.status === "voided" ? `↩️ Voided — ${settled.stake} CUTE$ refunded`
                : settled?.status === "sold" ? `💸 Sold early for ${settled.soldFor?.toLocaleString() ?? 0} CUTE$`
                : remaining > 0 ? "● Battle in progress"
                : resolutionStatus === "manual_review" ? "⚖️ Awaiting price oracle"
                : resolutionStatus === "resolving" ? "⌛ Capturing end price…"
                : resolutionStatus === "pending" ? "⌛ Settling…"
                : resolutionStatus === "voided" ? "↩️ Voided"
                : "🏁 Settled — see banner above"}
            </div>
          </div>
        </div>
        <div style={{ height: 8, borderRadius: 100, background: "#f3f4f6", overflow: "hidden", position: "relative" }}>
          <div style={{
            height: "100%", width: `${elapsedPct}%`,
            background: `linear-gradient(90deg, ${color}, ${color}dd)`,
            borderRadius: 100,
            transition: "width 0.5s ease",
          }} />
        </div>
        {placed && userBet && (
          <div style={{ marginTop: 10, fontSize: 12, color: "#666", fontWeight: 600 }}>
            {settled ? (
              settled.status === "won" ? (
                <>You staked <b>{userBet.stake} CUTE$</b> on <b>{userBet.side === "A" ? sideALabel : sideBLabel}</b> — won <b style={{ color: "#16a34a" }}>{settled.result?.payout?.toLocaleString() ?? 0} CUTE$</b> (net <b style={{ color: "#16a34a" }}>+{(settled.result?.netProfit ?? 0).toLocaleString()}</b>).</>
              ) : settled.status === "lost" ? (
                <>You staked <b>{userBet.stake} CUTE$</b> on <b>{userBet.side === "A" ? sideALabel : sideBLabel}</b> — lost. Better luck next round.</>
              ) : settled.status === "voided" ? (
                <>You staked <b>{userBet.stake} CUTE$</b> on <b>{userBet.side === "A" ? sideALabel : sideBLabel}</b> — voided, full refund.</>
              ) : settled.status === "sold" ? (
                <>You sold this position early for <b style={{ color: "#a855f7" }}>{settled.soldFor?.toLocaleString() ?? 0} CUTE$</b>.</>
              ) : null
            ) : (
              <>You staked <b style={{ color: "#111" }}>{userBet.stake} CUTE$</b> on <b style={{ color: userBet.side === "A" ? "#16a34a" : "#dc2626" }}>
                {userBet.side === "A" ? sideALabel : sideBLabel}
              </b>. Sit tight — payout settles when the timer hits zero.</>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * BattleLog — real, auditable activity for a battle. Everything here is
 * derived from actual data so players can verify their results:
 *   - Battle open: the real opening price + when the window started
 *   - Live predictions: real persona bets on THIS battle from the sim feed
 *   - Your entry: the player's own prediction if placed
 *   - Current standing: real % move since open + which side it favours
 *   - Resolution: when ended, the final price + winner
 */
function BattleLog({ battle }: { battle: { id: string; assets: string[]; type: string; sideA: { label: string }; sideB: { label: string }; durationLabel: string; endsInMs: number } }) {
  // Real Supabase predictions on this battle (replaces the synthetic feed).
  // Falls back to local sim if Supabase is offline.
  const { events: liveEvents } = useLiveActivity({ battleId: battle.id, limit: 8, pollMs: 6000 });
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick(n => n + 1), 2000);
    return () => clearInterval(t);
  }, []);

  const asset = battle.assets[0];
  const opening = openingFor(battle.id, asset);
  const ret = intraWindowReturn(battle.id, asset);
  const cur = getCachedPrices()?.[asset]?.usd ?? null;
  const ended = battle.endsInMs <= 0;

  // Real battle timing in the player's local timezone — verifiable.
  // endsAt is the authoritative resolution time; startAt = endsAt - duration.
  const totalDurationMs = (() => {
    const m = /^(\d+)(m|h)$/.exec(battle.durationLabel ?? "");
    if (!m) return 60 * 60 * 1000;
    return Number(m[1]) * (m[2] === "h" ? 3_600_000 : 60_000);
  })();
  const endsAt = battleEndsAtMs(battle.id, battle.endsInMs);
  const startedAt = endsAt - totalDurationMs;

  const fmtUsd = (n: number) => n >= 1000 ? "$" + n.toLocaleString("en-US", { maximumFractionDigits: 0 }) : n >= 1 ? "$" + n.toFixed(2) : "$" + n.toFixed(4);
  const fmtClock = (ts: number) => { const d = new Date(ts); return `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}:${String(d.getSeconds()).padStart(2,"0")}`; };
  // Full local-time stamp for the battle-start row (date + time + tz abbrev).
  const fmtLocal = (ts: number) => {
    const d = new Date(ts);
    const date = d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    const time = d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    const tz = new Intl.DateTimeFormat(undefined, { timeZoneName: "short" }).formatToParts(d).find(p => p.type === "timeZoneName")?.value ?? "";
    return `${date}, ${time} ${tz}`;
  };
  const ago = (ts: number) => { const s = Math.floor((Date.now() - ts) / 1000); if (s < 60) return `${s}s ago`; const m = Math.floor(s/60); return `${m}m ago`; };

  // Recent real predictions on this battle. ONLY real bot/user bets from
  // Supabase — never the synthetic Fight Club holder sim. If empty (e.g.
  // mock-only battle id with no server instance), the section hides itself.
  type FeedItem = { id: string | number; handle: string; isBot: boolean; side: "A" | "B"; stake: number; at: number };
  const battleBets: FeedItem[] = liveEvents.map(e => ({
    id: e.id, handle: e.handle, isBot: e.isBot, side: e.side, stake: e.stake, at: e.at,
  }));

  type LogRow = { ts: number; tone: "open" | "bet" | "info" | "result"; text: string };
  const rows: LogRow[] = [];

  // Opening line — real local-time start + real opening price (verifiable).
  if (opening != null) {
    rows.push({
      ts: startedAt,
      tone: "open",
      text: `Battle started ${fmtLocal(startedAt)} — ${asset} at ${fmtUsd(opening)}`,
    });
  } else {
    // Even before the opening price is captured, the start time is known.
    rows.push({
      ts: startedAt,
      tone: "open",
      text: `Battle started ${fmtLocal(startedAt)}`,
    });
  }

  // Current standing
  if (ret != null && cur != null) {
    const pct = ret * 100;
    const up = pct >= 0;
    const leading = up ? battle.sideA.label : battle.sideB.label;
    rows.push({
      ts: ended ? endsAt : Date.now(),
      tone: ended ? "result" : "info",
      text: ended
        ? `Settled ${fmtLocal(endsAt)} — ${asset} closed ${fmtUsd(cur)} (${up ? "+" : ""}${pct.toFixed(2)}% since open). ${leading} wins.`
        : `${asset} now ${fmtUsd(cur)} — ${up ? "▲ +" : "▼ "}${pct.toFixed(2)}% since open · ${leading} leading`,
    });
  }

  return (
    <div style={{ background: "#fff", borderRadius: 20, padding: "24px", border: "1.5px solid #f0f0f0" }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: "#aaa", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 16 }}>Battle Log</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {/* Derived rows (open + standing) */}
        {rows.map((r, i) => (
          <div key={`r${i}`} style={{ display: "flex", gap: 12, fontSize: 13, alignItems: "baseline" }}>
            <span style={{ fontSize: 14, flexShrink: 0 }}>{r.tone === "open" ? "🟢" : r.tone === "result" ? "🏁" : "📊"}</span>
            <span style={{ color: r.tone === "result" ? "#15803d" : "#333", fontWeight: r.tone === "result" ? 800 : 600 }}>{r.text}</span>
          </div>
        ))}

        {/* Live prediction feed for this battle (real data from Supabase) */}
        {battleBets.length > 0 && (
          <div style={{ borderTop: "1px solid #f3f4f6", marginTop: 4, paddingTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <div style={{ fontSize: 10, fontWeight: 800, color: "#bbb", textTransform: "uppercase", letterSpacing: "0.06em" }}>Recent predictions</div>
              <div style={{ fontSize: 10, fontWeight: 700, color: "#16a34a" }}>● live</div>
            </div>
            {battleBets.map(b => {
              const sideColor = b.side === "A" ? "#16a34a" : "#dc2626";
              const sideLabel = b.side === "A" ? battle.sideA.label : battle.sideB.label;
              return (
                <div key={b.id} style={{ display: "flex", gap: 10, fontSize: 13, alignItems: "baseline" }}>
                  <span style={{ fontFamily: "monospace", color: "#bbb", flexShrink: 0, fontSize: 11 }}>{ago(b.at)}</span>
                  <span style={{ color: "#333", fontWeight: 600 }}>
                    {b.isBot ? "🤖" : "👤"} <b style={{ fontFamily: b.isBot ? "inherit" : "monospace" }}>{b.handle}</b> backed <b style={{ color: sideColor }}>{sideLabel}</b> with {b.stake.toLocaleString()} CUTE$
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {rows.length === 0 && battleBets.length === 0 && (
          <div style={{ fontSize: 13, color: "#bbb", fontStyle: "italic" }}>Loading live battle data…</div>
        )}
      </div>
      <div style={{ fontSize: 10, color: "#ccc", marginTop: 14, lineHeight: 1.5 }}>
        Times are your local clock. Prices sourced live (CoinGecko + Coinbase + Binance, median). {fmtClock(Date.now())} now.
      </div>
    </div>
  );
}

/** A clear, stated resolution rule per battle type — the "contract" shown up front. */
function resolutionRule(battle: { type: string; assets: string[]; durationLabel: string }): string {
  const a = battle.assets[0];
  const b = battle.assets[1];
  const src = "median of CoinGecko + Coinbase + Binance";
  switch (battle.type) {
    case "updown":
      return `Resolves "Up" if ${a}'s price at window close is higher than at open, else "Down". ${battle.durationLabel} window, priced by ${src}.`;
    case "outperform":
      return `Resolves to whichever of ${a} / ${b} has the higher % return over the ${battle.durationLabel} window, priced by ${src}.`;
    case "abovebelow":
      return `Resolves on whether ${a} is above or below the target at window close (${battle.durationLabel}), priced by ${src}.`;
    case "volatility":
      return `Resolves on whether ${a} moves more than the threshold in either direction over ${battle.durationLabel}, priced by ${src}.`;
    case "clanwar":
      return `Resolves to the Fini family with the best combined performance over ${battle.durationLabel}, priced by ${src}.`;
    default:
      return `Resolves at window close (${battle.durationLabel}) using the ${src}. If sources disagree beyond tolerance, the battle is held for review.`;
  }
}
