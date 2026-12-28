/** One thing off the shelf, with everything you can do with it: get it, feed it to somebody, or put it on them. */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { GEAR, GEAR_RACES, type GearId } from "../../game/gear";
import { MAX_ENERGY, PANTRY_SNACKS, type SnackKind } from "../../game/energy";
import type { Fini } from "../../game/run/roster";
import { useAccount } from "../../state/accountStore";
import { useEnergy } from "../../state/energyStore";
import { displayFiniName } from "../../state/finiNamesStore";
import { favouriteFood } from "../../world/home";
import { cardPicture } from "../cards/FiniCard";
import { ItemIcon } from "../ItemIcon";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import { Energy } from "./Energy";
import { GearDoes } from "./GearDoes";

const ItemScene = lazy(() => import("./ItemScene"));
export type Thing = SnackKind | GearId;
const isGear = (id: Thing): id is GearId => id in GEAR;
/** The light behind each one. */
const GLOW: Record<Thing, string> = {
  berry: "#ff6f7d", acorn: "#f0a04b", chili: "#ff6a3c", chamomile: "#7fd0a8", lucky_charm: "#8fd05f", honey: "#ffc23d", fizzy_pop: "#ff6fae", picnic: "#ff8a6b",
  acornhelm: "#e8a55a", teacosy: "#58c4b4", chiliscarf: "#ff5f4c", berrypack: "#8ccf5a", starboots: "#7d9bff",
};

export function ItemOpen({ id, team, others, onClose }: { id: Thing; team: Fini[]; others: Fini[]; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), stars = useAccount((s) => s.stars), e = useEnergy();
  const [pop, setPop] = useState(0), [news, setNews] = useState(""), [bought, setBought] = useState(false);
  useEffect(() => { box.current?.showModal(); }, []);
  const gear = isGear(id) ? GEAR[id] : null, treat = isGear(id) ? null : PANTRY_SNACKS[id];
  const { name, price } = (gear ?? treat)!, have = isGear(id) ? e.gear[id] ?? 0 : e.pantry[id] ?? 0;
  const done = (words: string, yes = true) => { setNews(words); if (yes) setPop((n) => n + 1); };

  const get = () => { if (!(isGear(id) ? e.buyGear(id) : e.buySnack(id))) return; setBought(true); done(isGear(id) ? "It's yours. Who should wear it?" : "It's yours, and it's on the table in My Guys."); };
  const share = () => { if (treat) { const ate = e.feedTeam(team.map((f) => f.tokenId)); done(ate ? `They shared it. +${treat.energy} energy each.` : "They're all full. Keep it for later.", ate); } };
  const give = (f: Fini) => {
    const who = displayFiniName(f);
    if (isGear(id)) {
      const on = e.equipped[f.tokenId] === id;
      e.equip(f.tokenId, on ? null : id);
      return done(on ? `${who} took it off.` : `${who} is wearing the ${name}.`, !on);
    }
    const got = e.feed(f.tokenId, id);
    if (!got) return done(`${who} is full. Keep it for later.`, false);
    const more = [got.energy && `+${got.energy} energy`, got.closer && "you're a little closer"].filter(Boolean).join(", and ");
    done(`${who} ate it${id === favouriteFood(f.tokenId) ? ", their favourite" : ""}.${more ? ` ${more[0].toUpperCase()}${more.slice(1)}.` : ""}`);
  };
  const effect = !treat ? null : treat.team ? `+${treat.energy} energy for your three` : treat.energy >= MAX_ENERGY ? "All their energy back" : `+${treat.energy} energy`;
  const eaters = gear ? team : [...team, ...others];

  return (
    <dialog ref={box} className="item-open" aria-label={name} style={{ ["--glow" as string]: GLOW[id] }} onClose={onClose} onClick={(ev) => { if (ev.target === ev.currentTarget) box.current?.close(); }}>
      <div className="item-open__in">
        <div className="item-open__stage">
          <ArenaErrorBoundary fallback={<ItemIcon id={id} />}><Suspense fallback={null}><ItemScene id={id} pop={pop} glow={GLOW[id]} /></Suspense></ArenaErrorBoundary>
        </div>
        <div className="item-open__side">
          <h2>{name}</h2>
          {gear ? <GearDoes id={gear.id} /> : <p className="item-open__effect">{effect}</p>}
          <p className="item-open__news" role="status">{news || (treat ? treat.blurb : `Lasts one battle cup or ${GEAR_RACES} races.`)}</p>
          <button type="button" className="item-open__get" disabled={stars < price} onClick={get}>
            {stars < price ? `${price - stars} more Stars to get one` : <>Get one <span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.600l2.800 5.900 6.500.9-4.700 4.500 1.100 6.400L12 17.200l-5.700 3.100 1.100-6.400L2.700 9.400l6.500-.9Z" /></svg>{price}<i className="sr-only"> Stars</i></span></>}
          </button>
          <p className="item-open__have">{have ? `You have ${have}.` : gear && team.some((f) => e.equipped[f.tokenId] === id) ? "Press them again to take it off." : "You have none."}{have > 0 && !treat?.team && eaters.length > 0 && (gear ? " Press who should wear it." : " Press who should eat it.")}</p>
          {treat?.team ? (
            <button type="button" className="item-open__share" disabled={!have || !team.length} onClick={share}>Share it with your three</button>
          ) : (
            <ul className="item-open__who">
              {eaters.map((f) => {
                const on = gear && e.equipped[f.tokenId] === id, worn = e.equipped[f.tokenId], loves = !gear && favouriteFood(f.tokenId) === id, full = e.energyOf(f.tokenId);
                return (
                  <li key={f.tokenId}>
                    <button type="button" disabled={!have && !on} aria-pressed={gear ? !!on : undefined} aria-label={`${gear ? (on ? "Take it off" : "Put it on") : "Feed"} ${displayFiniName(f)}${gear ? "" : `, energy ${full} of ${MAX_ENERGY}`}${loves ? ", their favourite" : ""}`} onClick={() => give(f)}>
                      <span><img src={cardPicture(f.tokenId)} alt="" draggable={false} />{gear && worn && <em><ItemIcon id={worn} /></em>}{loves && <b>Loves it</b>}</span>
                      {displayFiniName(f)}
                      {!gear && <Energy of={full} />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {bought && treat && team.length > 0 && <Link className="item-open__room" to="/start">Go to My Guys</Link>}
        </div>
        <button type="button" className="item-open__shut" aria-label="Put it back" onClick={() => box.current?.close()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
      </div>
    </dialog>
  );
}
