import { useRef, useState } from "react";
import { MOST_OF_ONE, packFor, SNACK_LIST, SNACKS, loves, type DojoUnit, type SnackId } from "../game/dojo";
import { ItemIcon } from "./ItemIcon";
import "./packBag.css";

/** Before a cup: take snacks off the pantry shelves. They have to last until the end of it. */
export function PackBag({ team, size, cup, go }: { team: DojoUnit[]; size: number; cup: string; go: (bag: SnackId[]) => void }) {
  const [bag, setBag] = useState<SnackId[]>([]);
  /** Where on the shelf the last snack stood, so it can hop from there into the basket. */
  const from = useRef<DOMRect | null>(null);
  const room = size - bag.length;
  const count = (id: SnackId) => bag.filter((x) => x === id).length;

  const land = (el: HTMLButtonElement | null) => {
    if (!el || !from.current) return;
    const a = from.current;
    const b = el.getBoundingClientRect();
    from.current = null;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const x = a.x + a.width / 2 - b.x - b.width / 2;
    const y = a.y + a.height / 2 - b.y - b.height / 2;
    el.animate(
      [
        { transform: `translate(${x}px, ${y}px) scale(${a.width / b.width})` },
        { transform: `translate(${x / 2}px, ${y / 2 - 60}px) rotate(-14deg)`, offset: 0.5 },
        { transform: "none" },
      ],
      { duration: 420, easing: "ease-in-out" },
    );
  };

  return (
    <main className="pack-bag">
      <header>
        <h1>Raid the pantry</h1>
        <p>
          Take {size} snacks. They have to last all three battles of the {cup} Cup.
        </p>
      </header>
      <ul className="pantry-shelves">
        {SNACK_LIST.map((s) => {
          const n = count(s.id);
          const fans = team.filter((u) => loves(u, s.id));
          return (
            <li key={s.id}>
              <button
                type="button"
                disabled={!room || n >= MOST_OF_ONE}
                aria-label={`Take ${s.name}: ${s.summary}. ${MOST_OF_ONE - n} left on the shelf${fans.length ? `. ${fans.map((u) => u.name).join(" and ")} loves it` : ""}`}
                onClick={(e) => {
                  from.current = e.currentTarget.querySelector(".is-here:last-child img")?.getBoundingClientRect() ?? null;
                  setBag([...bag, s.id]);
                }}
              >
                <span className="pantry-shelves__stock">
                  {Array.from({ length: MOST_OF_ONE - n }, (_, i) => (
                    <span key={i} className="is-here">
                      <ItemIcon id={s.id} />
                    </span>
                  ))}
                </span>
                <span className="pantry-shelves__label">
                  <strong>{s.name}</strong>
                  <small>{s.summary}</small>
                  {fans.length > 0 && <em>♥ {fans.map((u) => u.name).join(", ")}</em>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <footer>
        <div className="pack-basket" role="group" aria-label={`Your basket, ${bag.length} of ${size}. Tap a snack to put it back`}>
          {bag.map((id, i) => (
            <button key={i} ref={i === bag.length - 1 ? land : undefined} type="button" aria-label={`Put back ${SNACKS[id].name}`} onClick={() => setBag(bag.filter((_, k) => k !== i))}>
              <ItemIcon id={id} />
            </button>
          ))}
          <b aria-hidden="true">
            {bag.length} of {size}
          </b>
        </div>
        <div className="pack-bag__go">
          <button type="button" className="fb-button fb-button--light" disabled={!room} onClick={() => setBag(packFor(team, size, bag))}>
            Pick for me
          </button>
          <button type="button" className="fb-button" disabled={room > 0} onClick={() => go(bag)}>
            {room > 0 ? `Take ${room} more` : "Set off"}
          </button>
        </div>
      </footer>
    </main>
  );
}
