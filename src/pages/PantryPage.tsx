/** The Pantry (/pantry): shelves of treats that bring back energy, and of gear to wear in races and battles.
 *  Press a price and it's yours; press the thing itself for a closer look. Feeding and dressing happen in My Guys.
 *  Everything costs Stars earned by playing; nothing here can be bought with money. */
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { roster, type Fini } from "../game/run/roster";
import { MAX_ENERGY, PANTRY_SNACKS, type SnackKind } from "../game/energy";
import { GEAR_LIST } from "../game/gear";
import { useAccount } from "../state/accountStore";
import { useEnergy } from "../state/energyStore";
import { displayFiniName } from "../state/finiNamesStore";
import { cardPicture } from "../components/cards/FiniCard";
import { ItemIcon } from "../components/ItemIcon";
import { Energy } from "../components/pantry/Energy";
import { GearDoes } from "../components/pantry/GearDoes";
import { ItemOpen, isGear, thing, type Thing } from "../components/pantry/ItemOpen";
import { Price } from "../components/pantry/Price";
import "../styles/finiboo.css";
import "../components/pantry/shelf.css";
import "./pantry.css";

const byId = new Map<number, Fini>(roster.map((f) => [f.tokenId, f]));
const TREATS = Object.keys(PANTRY_SNACKS) as SnackKind[];
type Till = { id: Thing; ok: boolean; words: string; n: number };

export function PantryPage() {
  const { starters } = useAccount(), e = useEnergy(), [open, setOpen] = useState<Thing | null>(null), [till, setTill] = useState<Till | null>(null);
  const team = (starters ?? []).flatMap((id) => byId.get(id) ?? []), page = useRef<HTMLElement>(null), bought = useRef(0);
  const have = (id: Thing) => (isGear(id) ? e.gear[id] : e.pantry[id]) ?? 0;

  function get(id: Thing) {
    if (performance.now() - bought.current < 500) return; // a double tap buys one
    const { name, price } = thing(id), short = price - useAccount.getState().stars, n = (till?.n ?? 0) + 1;
    if (short > 0) return setTill({ id, ok: false, words: `${short} more ${short === 1 ? "Star" : "Stars"} to get the ${name}.`, n });
    if (!(isGear(id) ? e.buyGear(id) : e.buySnack(id))) return setTill({ id, ok: false, words: "That didn't go through. Try again.", n });
    bought.current = performance.now();
    setTill({ id, ok: true, words: !team.length ? "It's yours." : isGear(id) ? "Put it on them in My Guys." : "On the shelf in My Guys.", n });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    page.current?.querySelector(`[data-thing="${id}"] .item-icon`)?.animate(
      [{ transform: "none" }, { transform: "scale(1.12, 0.8)", offset: 0.18 }, { transform: "translateY(-46px) rotate(-10deg) scale(1.14)", offset: 0.5 }, { transform: "scale(1.1, 0.88)", offset: 0.82 }, { transform: "none" }],
      { duration: 560, easing: "ease-out" },
    );
  }
  // The message goes by itself after a while.
  useEffect(() => { if (!till) return; const t = setTimeout(() => setTill(null), 6000); return () => clearTimeout(t); }, [till]);

  return (
    <main ref={page} className="pantry pantry-wall">
      <header className="pantry__top">
        {starters && <Link to="/start" className="pantry__back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.500 5 8 12l6.500 7" /></svg>My Guys</Link>}
        <h1>Pantry</h1>
        <p>{starters ? "Press a price and it's yours." : <><Link to="/start">Pick your three</Link> and they can eat from here.</>}</p>
      </header>

      {team.length > 0 && (
        <ul className="pantry__team" aria-label="Your three">
          {team.map((f) => {
            const v = e.energyOf(f.tokenId), worn = e.equipped[f.tokenId];
            return (
              <li key={f.tokenId} className={v === 0 ? "is-asleep" : ""}>
                <img src={cardPicture(f.tokenId)} alt={`${displayFiniName(f)}, energy ${v} of ${MAX_ENERGY}${worn ? `, wearing the ${thing(worn).name}` : ""}`} draggable={false} />
                {worn && <em><ItemIcon id={worn} /></em>}
                <Energy of={v} />
              </li>
            );
          })}
        </ul>
      )}

      <section className="pantry__treats" aria-labelledby="treats">
        <h2 id="treats">Treats</h2>
        <ul className="shelf">
          {TREATS.map((id) => {
            const { name, price } = PANTRY_SNACKS[id], n = have(id);
            return (
              <li key={id} data-thing={id}>
                <button type="button" onClick={() => setOpen(id)} aria-label={`Look at ${name}. You have ${n}`}>
                  <ItemIcon id={id} />
                  {n > 0 && <span key={n} className="shelf__tag">{n}</span>}
                  <span className="shelf__name">{name}</span>
                </button>
                <Price name={name} price={price} onGet={() => get(id)} />
              </li>
            );
          })}
          <li aria-hidden="true" />
        </ul>
      </section>

      <section className="pantry__gear" aria-labelledby="gear">
        <h2 id="gear">Gear</h2>
        <p>It helps in races and in battles.</p>
        <ul>
          {GEAR_LIST.map(({ id, name, price }) => {
            const n = have(id), wearer = team.find((f) => e.equipped[f.tokenId] === id);
            return (
              <li key={id} data-thing={id}>
                <button type="button" className="pantry__look" onClick={() => setOpen(id)}>
                  <span className="pantry__piece"><ItemIcon id={id} />{wearer && <img src={cardPicture(wearer.tokenId)} alt={`Worn by ${displayFiniName(wearer)}`} draggable={false} />}</span>
                  <span className="pantry__words"><strong>{name}{n > 0 && <i key={n} className="shelf__tag" aria-label={`You have ${n}`}>{n}</i>}</strong><GearDoes id={id} /></span>
                </button>
                <Price name={name} price={price} onGet={() => get(id)} />
              </li>
            );
          })}
        </ul>
      </section>

      <div className="pantry__till" role="status">
        {till && !open && (
          <p key={till.n}>
            <ItemIcon id={till.id} />
            <span>{till.ok && <b>{thing(till.id).name}</b>}{till.words}</span>
            {till.ok && team.length > 0 && <Link to={`/start?wear=${till.id}`}>Go there</Link>}
          </p>
        )}
      </div>
      {open && <ItemOpen key={open} id={open} have={have(open)} team={team} got={till?.ok && till.id === open ? till.n : 0} news={till?.id === open ? till.words : ""} onGet={() => get(open)} onClose={() => setOpen(null)} />}
    </main>
  );
}
