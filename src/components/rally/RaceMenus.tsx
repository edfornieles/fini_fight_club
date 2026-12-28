import { forwardRef, type CSSProperties, type ReactNode } from "react";
import { itemLook, type Item } from "../../game/rally/items";
import type { Track } from "../../game/rally/course";
import { ItemIcon } from "./ItemIcon";

const svg = (d: string) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const icons = {
  back: svg("M15 4 7 12l8 8"),
  pause: svg("M8 5v14M16 5v14"),
  close: svg("M5 5l14 14M19 5 5 19"),
  sound: svg("M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"),
  mute: svg("M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"),
  box: svg("M5 10h14v10H5zM3.500 6.500h17V10h-17zM12 6.500V20M12 6.500C7 6.500 6.500 3 9 3s3 3.500 3 3.500S12.500 3 15 3s2 3.500-3 3.500"),
  hands: svg("M4 8h16M16 4l4 4-4 4M20 16H4M8 12l-4 4 4 4"),
  kart: svg("M4 15.500 6 10h7l4 4 3 1v2.500h-2M4 15.500v2h1.500M9.500 17.500h4.500M7.500 19.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM16 19.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM9 10V7h3"),
  cup: svg("M7 4h10v6a5 5 0 0 1-10 0zM7 6H4c0 3.500 1.500 5 3.500 5M17 6h3c0 3.500-1.500 5-3.500 5M12 15v4M8.500 20h7"),
  lock: svg("M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"),
};

/** What floats in the air of each course. */
const AIR: Record<Track, { tints: string[]; falls: string[] }> = {
  wood: { tints: ["#ffd95f", "#fff3c4", "#ffb347"], falls: ["leaf", "leaf", "star", "acorn", "leaf"] },
  cove: { tints: ["#fff", "#bdf1ff", "#ffd95f"], falls: ["bubble", "star", "bubble"] },
  star: { tints: ["#ffd95f", "#fff", "#ff9ed2", "#7fd3ff"], falls: ["star"] },
};
const LEAVES = ["#e8872e", "#c4552a", "#ffd95f", "#7f9a3c"];
/** Bits of light in the air, or things falling through it. They are always in the same places, so nothing jumps when the page updates. */
export function Glitter({ world, count = 14, falling = false }: { world: Track; count?: number; falling?: boolean }) {
  const { tints, falls } = AIR[world];
  return (
    <div className={"race-glitter" + (falling ? " is-falling" : "")} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <i key={i} className={falling ? `is-${falls[i % falls.length]}` : undefined} style={{ left: `${(i * 61.8) % 100}%`, top: falling ? undefined : `${8 + ((i * 37.3) % 62)}%`, "--n": i, "--size": `${9 + ((i * 7) % 5) * 4}px`, "--tint": falling && falls[i % falls.length] === "leaf" ? LEAVES[i % 4] : tints[i % tints.length] } as CSSProperties} />
      ))}
    </div>
  );
}

/** A sheet over the race: from the bottom on a phone, in the middle on a computer. */
export const RaceSheet = forwardRef<HTMLDialogElement, { title: string; children: ReactNode }>(function RaceSheet({ title, children }, ref) {
  return (
    <dialog ref={ref} className="race-sheet" aria-label={title} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
      <div>
        <header>
          <h2>{title}</h2>
          <button className="race-round" aria-label="Close" onClick={(e) => e.currentTarget.closest("dialog")!.close()}>
            {icons.close}
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
});

const KINDS: [string, string, Item[]][] = [
  ["Go faster", "#ffcb2e", ["Peach", "Basket", "Nectar", "Kite", "Spring", "Dew"]],
  ["Slow them down", "#ff9ed2", ["Pearl", "Acorn", "Oak", "Ember", "Maple", "Fizz", "Wisp", "Choir", "Crown", "Honey", "Hive", "Puff", "Peony", "Frost", "Pollen"]],
  ["Stay safe", "#7fd3ff", ["Aurora", "Shellbell", "Bud", "Veil"]],
  ["A bit of everything", "#b7a4ff", ["Picnic"]],
];
export function ItemGuide({ track }: { track: Track }) {
  return (
    <div className="race-things">
      {KINDS.map(([title, colour, kinds]) => (
        <section key={title} style={{ background: colour }}>
          <h3>{title}</h3>
          <ul>
            {kinds.map((k) => {
              const look = itemLook(k, track);
              return (
                <li key={k}>
                  <ItemIcon kind={k} ball={look.ball} />
                  <div>
                    <b>{look.name}</b>
                    <p>{look.description}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
