/**
 * PriceGraph — live SVG line chart for one or two assets in a battle.
 *
 * Each asset's series is normalised to % change from the battle's opening
 * price, so a 1-asset Up/Down battle shows the line crossing the 0% baseline,
 * and a 2-asset Outperform battle overlays both lines on the same % axis —
 * you can literally watch one currency pull ahead of the other.
 *
 * Data comes from velocity.priceSeries (the rolling per-asset history fed by
 * useLivePrices) anchored to the battle's opening price from openingPrices.
 * Re-renders on a 1s tick passed down via the `tick` prop so it animates live.
 */
import { useEffect, useState } from "react";
import { priceSeries, latestPrice } from "../lib/velocity";
import { openingFor, intraWindowReturn, snapBattleOpening } from "../lib/openingPrices";
import { seedHistoryFor } from "../lib/historicalPrices";

interface SeriesConfig {
  asset: string;
  color: string;
}

export function PriceGraph({
  battleId,
  series,
  windowMs,
  height = 180,
}: {
  battleId: string;
  series: SeriesConfig[];
  windowMs: number;
  height?: number;
}) {
  const W = 600; // viewBox width (scales responsively)
  const H = height;
  const padTop = 16, padBottom = 22;
  const padX = 8, padRight = 46; // extra right room for the % axis labels

  const now0 = Date.now();
  // Build normalised (% change from opening) point arrays for each asset.
  // We prepend a synthetic anchor at the window start (0% = opening price) so
  // the line is meaningful from the very first render, before enough live
  // samples have accumulated.
  const lines = series.map(({ asset, color }) => {
    const opening = openingFor(battleId, asset);
    const raw = priceSeries(asset, windowMs);
    const pts = raw.map(s => ({
      ts: s.ts,
      pct: opening && opening > 0 ? ((s.price - opening) / opening) * 100 : 0,
    }));
    // Prepend the opening anchor if we have an opening and the first real
    // sample is later than the window start.
    if (opening && opening > 0) {
      const anchorTs = now0 - windowMs;
      if (pts.length === 0 || pts[0].ts > anchorTs + 1000) {
        pts.unshift({ ts: anchorTs, pct: 0 });
      }
    }
    const lp = latestPrice(asset);
    const latestPct = opening && opening > 0 && lp ? ((lp - opening) / opening) * 100 : (pts.length ? pts[pts.length - 1].pct : 0);
    return { asset, color, pts, opening, latestPct };
  });

  // Time + value domain across all lines
  const allPts = lines.flatMap(l => l.pts);
  const hasData = allPts.length >= 2;

  // y-domain: AUTO-FIT to the data so the lines fill the frame and small moves
  // read as big ones. Up/Down keeps the 0% baseline in view (it's the win line).
  // Vs mode zooms tight to the two lines — both coins usually sit on the same
  // side of 0, so a symmetric-around-0 frame wasted half the height and made the
  // gap look flat; fitting to the lines makes their divergence/crossing pop.
  const isVs = series.length > 1;
  const pcts = allPts.map(p => p.pct);
  let lo = pcts.length ? Math.min(...pcts) : -0.5;
  let hi = pcts.length ? Math.max(...pcts) : 0.5;
  if (!isVs) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); } // keep the win line visible
  let span = hi - lo;
  const MIN_SPAN = isVs ? 0.15 : 0.4; // % — floor so we don't over-zoom into noise
  if (span < MIN_SPAN) { const mid = (hi + lo) / 2; lo = mid - MIN_SPAN / 2; hi = mid + MIN_SPAN / 2; span = MIN_SPAN; }
  const pad = Math.max(span * 0.14, 0.02);
  const yMin = lo - pad, yMax = hi + pad;
  const labelDp = span < 1 ? 2 : span < 5 ? 1 : 0; // axis-label precision for the zoom level

  // x-domain: window
  const now = Date.now();
  const tMin = now - windowMs, tMax = now;

  const xOf = (ts: number) => padX + ((ts - tMin) / (tMax - tMin)) * (W - padX - padRight);
  const yOf = (pct: number) => padTop + ((yMax - pct) / (yMax - yMin)) * (H - padTop - padBottom);
  // 0% baseline clamped into view, so area fills never shoot off-canvas when the
  // frame is zoomed away from zero (Vs mode often sits entirely above/below 0).
  const zeroY = Math.min(H - padBottom, Math.max(padTop, yOf(0)));

  // CoinGecko-style % gridlines: pick a "nice" step and draw evenly.
  const niceStep = (span: number) => {
    const raw = span / 4;
    const pow = Math.pow(10, Math.floor(Math.log10(raw)));
    const n = raw / pow;
    const step = n >= 5 ? 5 : n >= 2 ? 2 : 1;
    return step * pow;
  };
  const step = niceStep(yMax - yMin);
  const gridVals: number[] = [];
  for (let v = Math.ceil(yMin / step) * step; v <= yMax; v += step) gridVals.push(Number(v.toFixed(4)));

  // Time markers (3 evenly spaced) for the bottom axis
  const timeMarks = [0, 0.5, 1].map(f => tMin + f * (tMax - tMin));
  const fmtClock = (ts: number) => {
    const d = new Date(ts);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };

  return (
    <div style={{ width: "100%", fontFamily: "'Nunito', system-ui, sans-serif" }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }} preserveAspectRatio="none">
        {/* Horizontal % gridlines + right-axis labels (CoinGecko style) */}
        {gridVals.map(v => {
          const y = yOf(v);
          const isZero = Math.abs(v) < 1e-9;
          return (
            <g key={v}>
              <line x1={padX} y1={y} x2={W - padRight} y2={y}
                stroke={isZero ? "#d1d5db" : "#f1f3f5"} strokeWidth={isZero ? 1.5 : 1}
                strokeDasharray={isZero ? "4 4" : undefined} />
              <text x={W - padRight + 6} y={y + 3.5} fontSize="10" fill="#aaa" fontWeight="700">
                {v > 0 ? "+" : ""}{v.toFixed(labelDp)}%
              </text>
            </g>
          );
        })}
        {/* Bottom time axis */}
        {timeMarks.map((ts, i) => (
          <text key={ts} x={xOf(ts)} y={H - 6} fontSize="9" fill="#bbb" fontWeight="600"
            textAnchor={i === 0 ? "start" : i === timeMarks.length - 1 ? "end" : "middle"}>
            {fmtClock(ts)}
          </text>
        ))}

        {!hasData && (
          <text x={W / 2} y={H / 2} fontSize="13" fill="#bbb" textAnchor="middle" fontWeight="600">
            Gathering live price data…
          </text>
        )}

        {/* Vs mode: shade the gap BETWEEN the two lines in the current leader's
            colour, so "one pulling ahead" is the loud visual. The band pinches
            to nothing where they cross and swells as they diverge. */}
        {hasData && isVs && lines.length === 2 && lines[0].pts.length > 1 && lines[1].pts.length > 1 && (() => {
          const [la, lb] = lines;
          const aLeads = la.latestPct >= lb.latestPct;
          const top = aLeads ? la : lb, bot = aLeads ? lb : la;
          const topD = top.pts.map((p, i) => `${i === 0 ? "M" : "L"} ${xOf(p.ts).toFixed(1)} ${yOf(p.pct).toFixed(1)}`).join(" ");
          const botRev = [...bot.pts].reverse().map(p => `L ${xOf(p.ts).toFixed(1)} ${yOf(p.pct).toFixed(1)}`).join(" ");
          return <path d={`${topD} ${botRev} Z`} fill={top.color} opacity={0.14} />;
        })()}

        {hasData && lines.map(line => {
          if (line.pts.length < 2) return null;
          const d = line.pts.map((p, i) => `${i === 0 ? "M" : "L"} ${xOf(p.ts).toFixed(1)} ${yOf(p.pct).toFixed(1)}`).join(" ");
          // Up/Down: soft area fill toward the (clamped) zero baseline. Vs mode
          // uses the between-lines band above instead, so skip the per-line fill.
          const areaD = `${d} L ${xOf(line.pts[line.pts.length - 1].ts).toFixed(1)} ${zeroY.toFixed(1)} L ${xOf(line.pts[0].ts).toFixed(1)} ${zeroY.toFixed(1)} Z`;
          return (
            <g key={line.asset}>
              {!isVs && <path d={areaD} fill={line.color} opacity={0.08} />}
              <path d={d} fill="none" stroke={line.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
              {/* End dot + label */}
              {(() => {
                const last = line.pts[line.pts.length - 1];
                return (
                  <>
                    <circle cx={xOf(last.ts)} cy={yOf(last.pct)} r="3.5" fill={line.color} />
                  </>
                );
              })()}
            </g>
          );
        })}
      </svg>

      {/* Legend */}
      <div style={{ display: "flex", gap: 18, justifyContent: "center", marginTop: 6 }}>
        {lines.map(line => {
          const up = line.latestPct >= 0;
          return (
            <div key={line.asset} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700 }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: line.color, display: "inline-block" }} />
              <span style={{ color: "#111" }}>{line.asset}</span>
              <span style={{ color: up ? "#16a34a" : "#dc2626", fontFamily: "monospace" }}>
                {up ? "▲ +" : "▼ "}{line.latestPct.toFixed(2)}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * LiveMarketCard — battle-page wrapper around PriceGraph.
 *
 * Self-contained: snaps the battle opening on mount, ticks every second to
 * animate the graph, and shows a big per-asset "% since open" readout above
 * the chart. Drop it on the battle page for any updown/outperform battle.
 */
export function LiveMarketCard({
  battleId,
  assets,
  colors,
  durationLabel,
}: {
  battleId: string;
  assets: string[];
  colors: Record<string, string>;
  durationLabel: string;
}) {
  const [, setTick] = useState(0);
  const windowMs = parseDurationLabel(durationLabel);
  useEffect(() => {
    // Fetch REAL recent history from CoinGecko so the graph shows a real curve
    // immediately and the opening price is the true window-start price (not
    // "now"). Then keep ticking for live updates.
    // Seed each asset's history sequentially (not a parallel burst) so two
    // simultaneous Binance requests don't collide — a dropped one used to leave
    // the second asset permanently flat at 0%.
    let cancelled = false;
    (async () => {
      for (const a of assets) {
        if (cancelled) return;
        await seedHistoryFor(a, { battleId, windowMs });
        setTick(n => n + 1);
      }
    })();
    snapBattleOpening(battleId, assets);
    const t = setInterval(() => {
      snapBattleOpening(battleId, assets); // idempotent — only sets if not already set
      setTick(n => n + 1);
    }, 1000);
    return () => { cancelled = true; clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [battleId]);

  const series = assets.map(a => ({ asset: a, color: colors[a] ?? "#888" }));

  return (
    <div style={{ background: "#fff", borderRadius: 20, padding: "24px", border: "1.5px solid #f0f0f0", fontFamily: "'Nunito', system-ui, sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: "#aaa", textTransform: "uppercase", letterSpacing: "0.06em" }}>
          Live Price · since battle open
        </div>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 700, color: "#16a34a" }}>
          <span style={{
            width: 7, height: 7, borderRadius: 99, background: "#22c55e", display: "inline-block",
            animation: "fini-pulse 1.4s ease-in-out infinite",
          }} />
          LIVE
          <style>{`@keyframes fini-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }`}</style>
        </div>
      </div>

      {/* Big per-asset % readouts */}
      <div style={{ display: "flex", gap: 24, marginBottom: 18 }}>
        {assets.map(a => {
          const cur = latestPrice(a);
          // Pass the same live price the headline shows so the % can't drift
          // away from the displayed price.
          const ret = intraWindowReturn(battleId, a, cur ?? undefined);
          const open = openingFor(battleId, a);
          const pct = ret != null ? ret * 100 : null;
          const up = (pct ?? 0) >= 0;
          const col = colors[a] ?? "#111";
          return (
            <div key={a} style={{ flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 2 }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: col, display: "inline-block" }} />
                <span style={{ fontSize: 13, fontWeight: 800, color: "#111" }}>{a}</span>
              </div>
              {/* Current price + % move on the same line — the price is what
                  the player actually trades against, the % is the move since
                  open. Both are essential and now equally visible. */}
              <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
                <div style={{ fontSize: 26, fontWeight: 900, color: "#111", lineHeight: 1.1, fontFamily: "monospace", fontVariantNumeric: "tabular-nums" }}>
                  {cur != null ? fmtUsd(cur) : "—"}
                </div>
                <div style={{ fontSize: 18, fontWeight: 800, color: pct == null ? "#bbb" : up ? "#16a34a" : "#dc2626", lineHeight: 1.1, fontFamily: "monospace", fontVariantNumeric: "tabular-nums" }}>
                  {pct == null ? "" : `${up ? "▲ +" : "▼ "}${pct.toFixed(2)}%`}
                </div>
              </div>
              <div style={{ fontSize: 11, color: "#999", marginTop: 3 }}>
                {open != null
                  ? `opened ${fmtUsd(open)}`
                  : "waiting for price feed…"}
              </div>
            </div>
          );
        })}
      </div>

      {/* Graph */}
      <PriceGraph battleId={battleId} series={series} windowMs={windowMs} height={180} />
    </div>
  );
}

function parseDurationLabel(label?: string): number {
  if (!label) return 60 * 60 * 1000;
  const m = /^(\d+)(m|h)$/.exec(label.trim());
  if (!m) return 60 * 60 * 1000;
  return Number(m[1]) * (m[2] === "h" ? 3_600_000 : 60_000);
}

function fmtUsd(n: number): string {
  if (n >= 1000) return "$" + n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (n >= 1) return "$" + n.toFixed(2);
  return "$" + n.toFixed(4);
}
