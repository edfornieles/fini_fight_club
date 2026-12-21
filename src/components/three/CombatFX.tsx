import { Html } from "@react-three/drei";

/**
 * Floating combat text, the convention from Pokémon / Super Auto Pets / classic
 * RPGs: numbers pop at the struck fighter and drift up while fading.
 *
 *  - damage  → red "-12", bigger with 💥 on crit
 *  - heal    → green "+8 💚"
 *  - item    → gold "✨ Item"
 *  - ko      → dark-red "KO!" stamp
 *
 * Rendered as DOM via drei <Html> anchored to 3D slot positions, so the text
 * stays crisp at any zoom and animates with plain CSS.
 */

export type FxKind = "damage" | "heal" | "item" | "ko";

export type FxEvent = {
  key: number;
  position: [number, number, number];
  kind: FxKind;
  text: string;
};

const FX_STYLE: Record<FxKind, { color: string; size: number; anim: string }> = {
  damage: { color: "#dc2626", size: 24, anim: "fini-fct" },
  heal:   { color: "#10b981", size: 25, anim: "fini-fct-heal" },
  item:   { color: "#b45309", size: 20, anim: "fini-fct" },
  ko:     { color: "#7f1d1d", size: 30, anim: "fini-fct-ko" },
};

const KEYFRAMES = `
@keyframes fini-fct {
  0%   { opacity: 0; transform: translateY(10px) scale(0.6); }
  14%  { opacity: 1; transform: translateY(0) scale(1.18); }
  28%  { transform: translateY(-4px) scale(1); }
  100% { opacity: 0; transform: translateY(-48px) scale(0.95); }
}
@keyframes fini-fct-ko {
  0%   { opacity: 0; transform: scale(2.2) rotate(-6deg); }
  18%  { opacity: 1; transform: scale(1) rotate(-6deg); }
  70%  { opacity: 1; transform: scale(1) rotate(-6deg); }
  100% { opacity: 0; transform: scale(0.9) rotate(-6deg) translateY(-20px); }
}
@keyframes fini-fct-heal {
  0%   { opacity: 0; transform: translateY(6px) scale(0.5); }
  16%  { opacity: 1; transform: translateY(0) scale(1.25); }
  32%  { transform: translateY(-3px) scale(1); }
  100% { opacity: 0; transform: translateY(-54px) scale(1); }
}
/* expanding magical aura ring behind a heal */
@keyframes fini-heal-aura {
  0%   { opacity: 0; transform: scale(0.2); }
  25%  { opacity: 0.85; }
  100% { opacity: 0; transform: scale(2.6); }
}
/* sparkles that fan out and twinkle */
@keyframes fini-heal-spark {
  0%   { opacity: 0; transform: translate(0,0) scale(0.4); }
  30%  { opacity: 1; }
  100% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(1.1); }
}`;

// Sparkle offsets fanning out around a heal.
const HEAL_SPARKS: { dx: number; dy: number; delay: number; char: string }[] = [
  { dx: -34, dy: -28, delay: 0.02, char: "✦" },
  { dx: 32, dy: -32, delay: 0.10, char: "✧" },
  { dx: -40, dy: 6, delay: 0.16, char: "✦" },
  { dx: 38, dy: 2, delay: 0.06, char: "✧" },
  { dx: 0, dy: -46, delay: 0.12, char: "✦" },
];

export function CombatFX({ events }: { events: FxEvent[] }) {
  return (
    <>
      {events.map(e => {
        const s = FX_STYLE[e.kind];
        const isHeal = e.kind === "heal";
        return (
          <Html key={e.key} position={e.position} center zIndexRange={[40, 0]} style={{ pointerEvents: "none" }}>
            <style>{KEYFRAMES}</style>
            <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {isHeal && (
                <>
                  {/* magical aura ring */}
                  <div style={{
                    position: "absolute", width: 70, height: 70, borderRadius: "50%",
                    background: "radial-gradient(circle, rgba(52,211,153,0.55) 0%, rgba(16,185,129,0.18) 45%, rgba(16,185,129,0) 70%)",
                    animation: "fini-heal-aura 1.1s ease-out forwards",
                  }} />
                  {/* twinkling sparkles */}
                  {HEAL_SPARKS.map((sp, i) => (
                    <span key={i} style={{
                      position: "absolute", fontSize: 14, color: i % 2 ? "#a7f3d0" : "#fde68a",
                      // @ts-expect-error CSS custom props
                      "--dx": `${sp.dx}px`, "--dy": `${sp.dy}px`,
                      animation: `fini-heal-spark 1.0s ease-out ${sp.delay}s forwards`,
                      textShadow: "0 0 6px rgba(255,255,255,0.8)",
                    }}>{sp.char}</span>
                  ))}
                </>
              )}
              <div style={{
                position: "relative",
                animation: `${s.anim} 1.15s ease-out forwards`,
                fontWeight: 900,
                fontSize: s.size,
                color: s.color,
                fontFamily: "'Nunito', system-ui, sans-serif",
                whiteSpace: "nowrap",
                textShadow: isHeal
                  ? "0 0 10px rgba(52,211,153,0.9), 0 1px 0 rgba(255,255,255,0.9)"
                  : "0 1px 0 rgba(255,255,255,0.9), 0 2px 8px rgba(255,255,255,0.55)",
                WebkitTextStroke: "0.5px rgba(255,255,255,0.6)",
              }}>
                {e.text}
              </div>
            </div>
          </Html>
        );
      })}
    </>
  );
}
