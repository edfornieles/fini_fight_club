/**
 * Abstract "space" backdrop for the Crypto Arena duel: a soft cosmic gradient
 * with the two competing coins' live price lines drifting behind the fighters —
 * the same idea as the Explore card's chart, but dreamier and built for two
 * assets. Rendered as an HTML/SVG layer behind the (transparent) 3D canvas.
 *
 * For Up/Down battles (one asset) the second line is the asset's mirror — the
 * "Down" side — so there are always two lines reading against each other.
 */
import { useEffect, useState } from "react";
import { fetchPriceSeries } from "../lib/priceSeries";
import type { TimeWindow } from "../lib/familyDeltas";

function normalize(prices: number[], H: number, top: number, bottom: number): string[] {
  if (!prices || prices.length < 2) return [];
  const min = Math.min(...prices), max = Math.max(...prices);
  const span = max - min || 1;
  const W = 100;
  return prices.map((p, i) => {
    const x = (i / (prices.length - 1)) * W;
    const norm = (p - min) / span;            // 0..1
    const y = H - (top + norm * (bottom - top)) * H; // map into band
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  });
}
function pathFrom(pts: string[]): { line: string; area: string } {
  if (!pts.length) return { line: "", area: "" };
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p}`).join(" ");
  const area = `${line} L100 100 L0 100 Z`;
  return { line, area };
}

export function ArenaPriceBackdrop({ familyA, familyB, window = "1W", colorA = "#5ad1ff", colorB = "#ff8fd0" }: {
  familyA: string;
  familyB?: string;
  window?: TimeWindow;
  colorA?: string;
  colorB?: string;
}) {
  const [a, setA] = useState<number[] | null>(null);
  const [b, setB] = useState<number[] | null>(null);

  useEffect(() => {
    let on = true;
    fetchPriceSeries(familyA, window).then(s => { if (on) setA(s); }).catch(() => {});
    if (familyB) fetchPriceSeries(familyB, window).then(s => { if (on) setB(s); }).catch(() => {});
    else setB(null);
    return () => { on = false; };
  }, [familyA, familyB, window]);

  // Side A in the upper band, side B (or A's mirror = the "Down" line) lower, so
  // the two lines read as opposing forces rather than overlapping.
  const aPts = normalize(a ?? [], 100, 0.62, 0.92);
  const bSource = b ?? (a ? a.map(v => -v) : []); // mirror for Up/Down
  const bPts = normalize(bSource, 100, 0.10, 0.42);
  const A = pathFrom(aPts);
  const B = pathFrom(bPts);

  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}>
      <defs>
        <linearGradient id="arena-sky" x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0%" stopColor="#241b4e" />
          <stop offset="45%" stopColor="#3a2168" />
          <stop offset="100%" stopColor="#7a2f6e" />
        </linearGradient>
        <radialGradient id="arena-glow" cx="50%" cy="38%" r="70%">
          <stop offset="0%" stopColor="#ff9ad6" stopOpacity="0.35" />
          <stop offset="55%" stopColor="#7a4fd0" stopOpacity="0.10" />
          <stop offset="100%" stopColor="#241b4e" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="arena-areaA" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={colorA} stopOpacity="0.30" />
          <stop offset="100%" stopColor={colorA} stopOpacity="0" />
        </linearGradient>
        <linearGradient id="arena-areaB" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={colorB} stopOpacity="0.28" />
          <stop offset="100%" stopColor={colorB} stopOpacity="0" />
        </linearGradient>
        <filter id="arena-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="0.6" />
        </filter>
      </defs>

      {/* cosmic gradient + central glow */}
      <rect x="0" y="0" width="100" height="100" fill="url(#arena-sky)" />
      <rect x="0" y="0" width="100" height="100" fill="url(#arena-glow)" />

      {/* faint stars (deterministic positions) */}
      {STARS.map(([x, y, r, o], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#ffffff" opacity={o} />
      ))}

      {/* two drifting price lines */}
      {B.area && <>
        <path d={B.area} fill="url(#arena-areaB)" />
        <path d={B.line} fill="none" stroke={colorB} strokeWidth={0.9} strokeOpacity={0.85}
          vectorEffect="non-scaling-stroke" strokeLinejoin="round" filter="url(#arena-soft)" />
      </>}
      {A.area && <>
        <path d={A.area} fill="url(#arena-areaA)" />
        <path d={A.line} fill="none" stroke={colorA} strokeWidth={0.9} strokeOpacity={0.9}
          vectorEffect="non-scaling-stroke" strokeLinejoin="round" filter="url(#arena-soft)" />
      </>}
    </svg>
  );
}

// A scatter of stars — fixed so they don't twinkle/jump on re-render. [x,y,r,opacity]
const STARS: [number, number, number, number][] = [
  [8, 14, 0.5, 0.7], [22, 8, 0.35, 0.5], [37, 18, 0.4, 0.6], [52, 9, 0.5, 0.8],
  [66, 16, 0.35, 0.5], [78, 7, 0.45, 0.7], [90, 20, 0.4, 0.6], [14, 30, 0.3, 0.4],
  [44, 28, 0.35, 0.45], [60, 33, 0.3, 0.4], [84, 34, 0.4, 0.55], [30, 40, 0.3, 0.35],
  [72, 44, 0.3, 0.4], [95, 46, 0.35, 0.5], [4, 40, 0.35, 0.5],
];
