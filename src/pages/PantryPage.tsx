/** The Pantry (/pantry): shelves of treats that bring back energy, and of gear to wear in races and battles.
 *  Press a thing and it comes off the shelf. Everything costs Stars earned by playing; nothing here can be bought with money. */
import { useState } from "react";
import { Link } from "react-router-dom";
import { roster, type Fini } from "../game/run/roster";
import { MAX_ENERGY, PANTRY_SNACKS, formatWait, msToNext, type SnackKind } from "../game/energy";
import { GEAR, GEAR_LIST } from "../game/gear";
import { useAccount } from "../state/accountStore";
import { useEnergy } from "../state/energyStore";
import { displayFiniName } from "../state/finiNamesStore";
import { cardPicture } from "../components/cards/FiniCard";
import { ItemIcon } from "../components/ItemIcon";
import { Energy } from "../components/pantry/Energy";
import { GearDoes } from "../components/pantry/GearDoes";
import { ItemOpen, type Thing } from "../components/pantry/ItemOpen";
import "../styles/finiboo.css";
import "../components/pantry/shelf.css";
import "./pantry.css";

const byId = new Map<number, Fini>(roster.map((f) => [f.tokenId, f]));
const TREATS = Object.keys(PANTRY_SNACKS) as SnackKind[];
const known = (ids: number[]) => ids.map((id) => byId.get(id)).filter((f): f is Fini => !!f);

export function PantryPage() {
  const { starters, bench } = useAccount(), e = useEnergy(), [open, setOpen] = useState<Thing | null>(null);
  const team = known(starters ?? []);

  const place = (id: Thing, name: string, have: number) => (
    <li key={id}>
      <button type="button" onClick={() => setOpen(id)} aria-label={`${name}. You have ${have}`}>
        <ItemIcon id={id} />
        {have > 0 && <span className="shelf__tag">{have}</span>}
        <span className="shelf__name">{name}</span>
      </button>
    </li>
  );
  return (
    <main className="pantry pantry-wall">
      <header className="pantry__top">
        {starters && <Link to="/start" className="pantry__back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.500 5 8 12l6.500 7" /></svg>My Guys</Link>}
        <h1>Pantry</h1>
        <p>{starters ? "Press anything to take it off the shelf." : <><Link to="/start">Pick your three</Link> and they can eat from here.</>}</p>
      </header>

      {team.length > 0 && (
        <ul className="pantry__team" aria-label="Your three">
          {team.map((f) => {
            const v = e.energyOf(f.tokenId), worn = e.equipped[f.tokenId];
            return (
              <li key={f.tokenId} className={v === 0 ? "is-asleep" : ""}>
                <Link to={`/fini/${f.tokenId}`} aria-label={`${displayFiniName(f)}, energy ${v} of ${MAX_ENERGY}${worn ? `, wearing the ${GEAR[worn].name}` : ""}`}>
                  <img src={cardPicture(f.tokenId)} alt="" draggable={false} />
                  {worn && <em><ItemIcon id={worn} /></em>}
                  <b>{displayFiniName(f)}</b>
                  {v === 0 ? <small>Up in {formatWait(msToNext(e.energy[f.tokenId], Date.now()))}</small> : <Energy of={v} />}
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <section className="pantry__treats" aria-labelledby="treats">
        <h2 id="treats">Treats</h2>
        <ul className="shelf">
          {TREATS.map((k) => place(k, PANTRY_SNACKS[k].name, e.pantry[k] ?? 0))}
          <li aria-hidden="true" />
        </ul>
      </section>

      <section className="pantry__gear" aria-labelledby="gear">
        <h2 id="gear">Gear</h2>
        <p>Put it on them. It helps in races and in battles.</p>
        <ul>
          {GEAR_LIST.map((g) => {
            const have = e.gear[g.id] ?? 0, wearer = team.find((f) => e.equipped[f.tokenId] === g.id);
            return (
              <li key={g.id}>
                <button type="button" onClick={() => setOpen(g.id)}>
                  <span className="pantry__piece"><ItemIcon id={g.id} />{wearer && <img src={cardPicture(wearer.tokenId)} alt={`Worn by ${displayFiniName(wearer)}`} draggable={false} />}</span>
                  <span className="pantry__words"><strong>{g.name}{have > 0 && <i className="shelf__tag" aria-label={`You have ${have}`}>{have}</i>}</strong><GearDoes id={g.id} /></span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      {open && <ItemOpen key={open} id={open} team={team} others={known(bench)} onClose={() => setOpen(null)} />}
    </main>
  );
}
