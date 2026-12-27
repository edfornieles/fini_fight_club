import { useRef, useState, type CSSProperties } from "react";
import { MOST_OF_ONE, packFor, SNACK_LIST, loves, type DojoUnit, type SnackId } from "../../game/dojo";
import type { Boss } from "../../game/dojo/bosses";
import { useNarrow } from "../../hooks/useNarrow";
import { ItemIcon } from "../ItemIcon";
import { Basket } from "./Basket";
import "../pantry/shelf.css";
import "./packBag.css";

/** Before a cup: take snacks off the pantry shelves. They have to last until the end of it. */
export function PackBag({ team, size, boss, go }: { team: DojoUnit[]; size: number; boss: Boss; go: (bag: SnackId[]) => void }) {
  const [bag, setBag] = useState<SnackId[]>([]);
  /** Where on the shelf the last snack stood, so it can hop from there into the basket. */
  const from = useRef<DOMRect | null>(null);
  const across = useNarrow() ? 3 : 4;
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
    <main className="pack-bag pantry-wall">
      <header>
        <h1>Take {size} snacks</h1>
        <p>They have to last until {boss.unit.name}. <span>{boss.intro.split(". ")[0]}.</span></p>
      </header>
      <ul className="shelf" style={{ "--across": across } as CSSProperties}>
        {SNACK_LIST.map((s) => {
          const left = MOST_OF_ONE - count(s.id);
          const fans = team.filter((u) => loves(u, s.id));
          return (
            <li key={s.id}>
              <button
                type="button"
                disabled={!room || !left}
                aria-label={`Take ${s.name}: ${s.summary}. ${left} left on the shelf${fans.length ? `. A favourite of ${fans.map((u) => u.name).join(" and ")}` : ""}`}
                onClick={(e) => {
                  from.current = e.currentTarget.querySelector(".pack-bag__stock img:last-child")!.getBoundingClientRect();
                  setBag([...bag, s.id]);
                }}
              >
                <span className="pack-bag__stock">
                  {Array.from({ length: left }, (_, i) => (
                    <ItemIcon key={i} id={s.id} />
                  ))}
                </span>
                <span className="shelf__name">
                  {s.name}
                  <small>{s.summary}</small>
                  {fans.length > 0 && <em>♥ {fans.map((u) => u.name).join(", ")}</em>}
                </span>
              </button>
            </li>
          );
        })}
        {Array.from({ length: (across - (SNACK_LIST.length % across)) % across }, (_, i) => (
          <li key={i} aria-hidden="true" />
        ))}
      </ul>
      <footer>
        <Basket bag={bag} last={land} verb="Put back" label={`Your basket, ${bag.length} of ${size}`} onPress={(i) => setBag(bag.filter((_, k) => k !== i))}>
          {bag.length} of {size}
        </Basket>
        <div className="pack-bag__go">
          <button type="button" className="fb-button fb-button--light" disabled={!room} onClick={() => setBag(packFor(team, size, bag))}>
            Pick for me
          </button>
          <button type="button" className="fb-button is-star" disabled={room > 0} onClick={() => go(bag)}>
            {room > 0 ? `Take ${room} more` : "Set off"}
          </button>
        </div>
      </footer>
    </main>
  );
}
