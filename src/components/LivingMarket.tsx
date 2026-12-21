/**
 * "Living market" pieces for the battle page — the bits that make it feel like a
 * breathing market (Polymarket-style):
 *   - OddsLineGraph: the crowd-probability line moving over time
 *   - PoolDepth:     how much CUTE$ sits on each side (parimutuel order book)
 *   - LiveBetTicker: a scrolling feed of the latest predictions
 *   - FlashNum:      a number that flashes green/red when it ticks
 */
import { useEffect, useRef, useState } from "react";

const F = "'Nunito', system-ui, sans-serif";

/** Minimal shape the ticker needs — satisfied by both ActivityEvent (server)
 *  and mapped sim-feed entries (offline). */
export interface TickerEvent {
  id: number | string;
  handle: string;
  isBot: boolean;
  side: "A" | "B";
  stake: number;
  at: number;
}

// ── A number that flashes when it changes ────────────────────────────────────
export function FlashNum({ value, format, style }: {
  value: number;
  format?: (n: number) => string;
  style?: React.CSSProperties;
}) {
  const prev = useRef(value);
  const [flash, setFlash] = useState<"up" | "down" | null>(null);
  useEffect(() => {
    if (value === prev.current) return;
    setFlash(value > prev.current ? "up" : "down");
    prev.current = value;
    const t = setTimeout(() => setFlash(null), 650);
    return () => clearTimeout(t);
  }, [value]);
  return (
    <span style={{
      transition: "color 0.2s, background 0.2s",
      color: flash === "up" ? "#16a34a" : flash === "down" ? "#dc2626" : style?.color,
      background: flash ? (flash === "up" ? "#dcfce7" : "#fee2e2") : "transparent",
      borderRadius: 6, padding: flash ? "0 4px" : 0,
      ...style,
    }}>
      {format ? format(value) : value.toLocaleString()}
    </span>
  );
}

// ── Crowd-probability line over time ─────────────────────────────────────────
export function OddsLineGraph({ series, label, color = "#16a34a" }: {
  series: number[];
  label: string;
  color?: string;
}) {
  if (!series || series.length < 2) {
    return <div style={{ height: 92, display: "flex", alignItems: "center", justifyContent: "center", color: "#cbd5e1", fontSize: 12, fontWeight: 700 }}>Gathering live odds…</div>;
  }
  const W = 100, H = 100;
  // Auto-zoom to the moved range (min span so small wiggles still read), clamped 0–100.
  let lo = Math.min(...series), hi = Math.max(...series);
  const pad = Math.max((hi - lo) * 0.25, 3);
  lo = Math.max(0, lo - pad); hi = Math.min(100, hi + pad);
  const span = hi - lo || 1;
  const pts = series.map((p, i) => {
    const x = (i / (series.length - 1)) * W;
    const y = H - ((p - lo) / span) * H;
    return [x, y] as const;
  });
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`).join(" ");
  const area = `${line} L${W} ${H} L0 ${H} Z`;
  const cur = series[series.length - 1];
  const ref = series[Math.max(0, series.length - 30)];
  const delta = cur - ref;
  return (
    <div>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 6 }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: "#64748b" }}>{label} odds</div>
        <div style={{ fontSize: 13, fontWeight: 800, color: delta >= 0 ? "#16a34a" : "#dc2626" }}>
          {delta >= 0 ? "▲" : "▼"} {Math.abs(delta).toFixed(1)} pts
        </div>
      </div>
      <div style={{ position: "relative", height: 92 }}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ width: "100%", height: "100%", display: "block" }}>
          <defs>
            <linearGradient id="odds-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.22} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <path d={area} fill="url(#odds-area)" />
          <path d={line} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        {/* live dot at the leading edge */}
        <span style={{ position: "absolute", right: -3, top: `${(pts[pts.length - 1][1] / H) * 100}%`, transform: "translateY(-50%)", width: 8, height: 8, borderRadius: 99, background: color, boxShadow: `0 0 0 4px ${color}33` }} />
      </div>
    </div>
  );
}

// ── Pool depth — the parimutuel "order book" ─────────────────────────────────
export function PoolDepth({ sideALabel, sideBLabel, pctA, volume, feePct = 0 }: {
  sideALabel: string;
  sideBLabel: string;
  pctA: number;
  volume: number;
  feePct?: number;
}) {
  const pctB = 100 - pctA;
  const poolA = Math.round(volume * pctA / 100);
  const poolB = Math.max(0, volume - poolA);
  const keep = Math.max(0, 1 - feePct / 100); // house keeps (1−keep) of the PROFIT only
  // Profit-only vig → stake back + keep×profit, so a favourite always pays > 1×.
  const payA = pctA > 0 ? 1 + (100 / pctA - 1) * keep : 0;
  const payB = pctB > 0 ? 1 + (100 / pctB - 1) * keep : 0;
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 800, marginBottom: 5 }}>
        <span style={{ color: "#16a34a" }}>{sideALabel} · {poolA.toLocaleString()} CUTE$</span>
        <span style={{ color: "#dc2626" }}>{poolB.toLocaleString()} CUTE$ · {sideBLabel}</span>
      </div>
      <div style={{ display: "flex", height: 14, borderRadius: 100, overflow: "hidden", background: "#fee2e2" }}>
        <div style={{ width: `${pctA}%`, background: "linear-gradient(90deg,#22c55e,#16a34a)", transition: "width 0.5s" }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 700, color: "#94a3b8", marginTop: 5 }}>
        <span>backing pays {payA.toFixed(2)}×</span>
        <span>backing pays {payB.toFixed(2)}×</span>
      </div>
    </div>
  );
}

// ── Live bet ticker ──────────────────────────────────────────────────────────
function ago(ms: number): string {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  return `${Math.floor(s / 3600)}h`;
}
function icon(e: TickerEvent): string {
  if (e.isBot) return "🤖";
  return e.stake >= 1000 ? "🐋" : e.stake >= 200 ? "📊" : "🥚";
}
export function LiveBetTicker({ events, sideALabel, sideBLabel }: {
  events: TickerEvent[];
  sideALabel: string;
  sideBLabel: string;
}) {
  return (
    <div>
      <style>{`@keyframes lm-row-in { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: translateY(0); } }`}</style>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <span style={{ width: 7, height: 7, borderRadius: 99, background: "#22c55e", animation: "fini-pulse 1.4s ease-in-out infinite" }} />
        <span style={{ fontSize: 12, fontWeight: 800, color: "#64748b", textTransform: "uppercase", letterSpacing: 0.5 }}>Live predictions</span>
      </div>
      {events.length === 0 ? (
        <div style={{ fontSize: 12, color: "#cbd5e1", fontWeight: 700, padding: "12px 0" }}>Waiting for the next prediction…</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 280, overflowY: "auto" }}>
          {events.map(e => {
            const sideColor = e.side === "A" ? "#16a34a" : "#dc2626";
            const sideLabel = e.side === "A" ? sideALabel : sideBLabel;
            return (
              <div key={e.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", background: "#f8fafc", borderRadius: 10, animation: "lm-row-in 0.35s ease-out", fontFamily: F }}>
                <span style={{ fontSize: 16 }}>{icon(e)}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: "#111", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{e.handle}</div>
                  <div style={{ fontSize: 11, color: "#94a3b8", fontWeight: 600 }}>backed <span style={{ color: sideColor, fontWeight: 800 }}>{sideLabel}</span></div>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 900, color: "#111" }}>{e.stake.toLocaleString()}</div>
                  <div style={{ fontSize: 10, color: "#cbd5e1", fontWeight: 700 }}>{ago(e.at)} ago</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
