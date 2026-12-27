import { useState } from "react";
import { MOST_OF_ONE, packFor, SNACK_LIST, SNACKS, loves, type DojoUnit, type SnackId } from "../game/dojo";
import { ItemIcon } from "./ItemIcon";

/** Before a cup: choose the snacks that have to last until the end of it. */
export function PackBag({ team, size, cup, go }: { team: DojoUnit[]; size: number; cup: string; go: (bag: SnackId[]) => void }) {
  const [bag, setBag] = useState<SnackId[]>([]);
  const room = size - bag.length;
  const count = (id: SnackId) => bag.filter((x) => x === id).length;
  return (
    <main className="pack-bag">
      <header>
        <h1>Pack your bag</h1>
        <p>
          {size} snacks for the whole {cup} Cup. You hand them out between battles.
        </p>
      </header>
      <ul className="pack-bag__shelf">
        {SNACK_LIST.map((s) => {
          const n = count(s.id);
          const fans = team.filter((u) => loves(u, s.id));
          return (
            <li key={s.id}>
              <button
                type="button"
                className={n ? "is-in" : ""}
                disabled={!room || n >= MOST_OF_ONE}
                aria-label={`Pack ${s.name}: ${s.summary}. ${n} in your bag`}
                onClick={() => setBag([...bag, s.id])}
              >
                <ItemIcon id={s.id} />
                <span>
                  <strong>{s.name}</strong>
                  <small>{s.summary}</small>
                  {fans.length > 0 && <em>♥ {fans.map((u) => u.name).join(", ")}</em>}
                </span>
                {n > 0 && <b>{n}</b>}
              </button>
            </li>
          );
        })}
      </ul>
      <footer>
        <div className="pack-bag__slots" role="group" aria-label="In your bag. Tap a snack to take it out">
          {Array.from({ length: size }, (_, i) =>
            bag[i] ? (
              <button key={i} type="button" aria-label={`Take out ${SNACKS[bag[i]].name}`} onClick={() => setBag(bag.filter((_, k) => k !== i))}>
                <ItemIcon id={bag[i]} />
              </button>
            ) : (
              <i key={i} />
            ),
          )}
        </div>
        <div className="pack-bag__go">
          <button type="button" className="dojo-btn light" disabled={!room} onClick={() => setBag(packFor(team, size, bag))}>
            Pack for me
          </button>
          <button type="button" className="dojo-btn" disabled={room > 0} onClick={() => go(bag)}>
            {room > 0 ? `Pick ${room} more` : "Set off →"}
          </button>
        </div>
      </footer>
    </main>
  );
}
