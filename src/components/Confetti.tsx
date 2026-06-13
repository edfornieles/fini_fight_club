/**
 * Confetti — a one-shot celebration burst. Mount it (e.g. when the player wins)
 * and it rains colourful pieces for a few seconds. Pure CSS/DOM, no deps. The
 * parent controls lifetime: mount to fire, unmount when done.
 */
const COLORS = ["#f472b6", "#fbbf24", "#34d399", "#60a5fa", "#a78bfa", "#fb7185", "#facc15"];
const PIECES = 90;

export function Confetti() {
  return (
    <div aria-hidden style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 9999, overflow: "hidden" }}>
      <style>{`
        @keyframes fini-confetti-fall {
          0%   { transform: translateY(-12vh) rotate(0deg);   opacity: 1; }
          100% { transform: translateY(112vh) rotate(720deg); opacity: 1; }
        }
      `}</style>
      {Array.from({ length: PIECES }).map((_, i) => {
        // Deterministic-ish spread from the index so it looks scattered.
        const left = (i * 37) % 100;
        const delay = (i % 10) * 0.12;
        const dur = 2.4 + ((i * 13) % 18) / 10;       // 2.4–4.2s
        const size = 7 + ((i * 7) % 8);                // 7–14px
        const color = COLORS[i % COLORS.length];
        const round = i % 3 === 0;
        return (
          <div key={i} style={{
            position: "absolute",
            top: 0,
            left: `${left}%`,
            width: size,
            height: round ? size : size * 0.5,
            background: color,
            borderRadius: round ? "50%" : 2,
            opacity: 0,
            animation: `fini-confetti-fall ${dur}s linear ${delay}s 1 forwards`,
          }} />
        );
      })}
    </div>
  );
}
