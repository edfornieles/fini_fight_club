/**
 * Caring for your Fini — feed, pet, play. Purely aesthetic for now: each action
 * sends a little burst of treats/hearts up from the Fini and makes it do a happy
 * dance for a few seconds. We remember when you last did each, per Fini, so it
 * feels like a pet you look after. (Hooks for later: hunger, friendship.)
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type CareAction = "feed" | "pet" | "play";

export const CARE: Record<CareAction, { label: string; emoji: string; burst: string[]; verb: string }> = {
  feed: { label: "Feed", emoji: "🍓", burst: ["🍓", "🍰", "🍪", "🍓"], verb: "Fed" },
  pet:  { label: "Pet",  emoji: "🤗", burst: ["💖", "💕", "✨", "💗"], verb: "Petted" },
  play: { label: "Play", emoji: "🎾", burst: ["🎾", "⭐", "🎈", "✨"], verb: "Played" },
};

interface CareState {
  last: Record<string, Partial<Record<CareAction, number>>>;
  care: (tokenId: number | string, action: CareAction) => void;
}

export const useFiniCare = create<CareState>()(
  persist(
    (set) => ({
      last: {},
      care: (tokenId, action) =>
        set((s) => ({
          last: { ...s.last, [String(tokenId)]: { ...s.last[String(tokenId)], [action]: Date.now() } },
        })),
    }),
    { name: "fini-care-v1" },
  ),
);

function ago(ts?: number): string | null {
  if (!ts) return null;
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

const S = { fontFamily: "'Nunito', system-ui, sans-serif" };

/** Row of care buttons. `onCare` lets the parent trigger the burst + happy dance. */
export function CareBar({ tokenId, onCare }: { tokenId: number; onCare: (a: CareAction) => void }) {
  const last = useFiniCare((s) => s.last[String(tokenId)]) ?? {};
  const care = useFiniCare((s) => s.care);
  const recent = (Object.keys(CARE) as CareAction[])
    .filter((a) => last[a])
    .sort((a, b) => (last[b] ?? 0) - (last[a] ?? 0))[0];

  return (
    <div style={{ ...S, marginTop: 12 }}>
      <div style={{ display: "flex", gap: 8 }}>
        {(Object.keys(CARE) as CareAction[]).map((a) => (
          <button
            key={a}
            onClick={() => { care(tokenId, a); onCare(a); }}
            style={{
              ...S, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6,
              padding: "7px 14px", borderRadius: 999, border: "1.5px solid #f3d9e8",
              background: "#fff", color: "#be185d", fontWeight: 800, fontSize: 13,
              boxShadow: "0 2px 6px rgba(190,24,93,0.06)",
            }}
          >
            <span style={{ fontSize: 16 }}>{CARE[a].emoji}</span>{CARE[a].label}
          </button>
        ))}
      </div>
      {recent && (
        <div style={{ fontSize: 12, color: "#a898a2", marginTop: 6, fontWeight: 600 }}>
          {CARE[recent].verb} {ago(last[recent])}
        </div>
      )}
    </div>
  );
}

/** Treats/hearts floating up out of the Fini's tile. Re-mount (new key) to replay. */
export function CareBurst({ action }: { action: CareAction }) {
  const items = CARE[action].burst;
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "visible", zIndex: 3 }}>
      <style>{`
        @keyframes fini-care-float {
          0%   { transform: translate(0, 0) scale(0.6); opacity: 0; }
          15%  { opacity: 1; transform: translate(var(--dx), -14px) scale(1.1); }
          100% { transform: translate(calc(var(--dx) * 2), -120px) scale(0.9); opacity: 0; }
        }
      `}</style>
      {items.concat(items).map((e, i) => (
        <span
          key={i}
          style={{
            position: "absolute", left: `${30 + (i * 37) % 45}%`, bottom: "22%", fontSize: 22,
            animation: `fini-care-float 1.6s ease-out ${i * 0.12}s both`,
            ["--dx" as any]: `${(i % 2 ? 1 : -1) * (6 + (i * 5) % 14)}px`,
          }}
        >{e}</span>
      ))}
    </div>
  );
}
