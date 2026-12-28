/** A closer look at one thing off the shelf: what it is, what it does, and what it costs. */
import { lazy, Suspense, useEffect, useRef } from "react";
import { GEAR, GEAR_RACES, type GearId } from "../../game/gear";
import { MAX_ENERGY, PANTRY_SNACKS, type SnackKind } from "../../game/energy";
import type { Fini } from "../../game/run/roster";
import { displayFiniName } from "../../state/finiNamesStore";
import { favouriteFood } from "../../world/home";
import { ItemIcon } from "../ItemIcon";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import { GearDoes } from "./GearDoes";
import { Price } from "./Price";

const ItemScene = lazy(() => import("./ItemScene"));
export type Thing = SnackKind | GearId;
export const isGear = (id: Thing): id is GearId => id in GEAR;
export const thing = (id: Thing) => (isGear(id) ? GEAR[id] : PANTRY_SNACKS[id]);
/** The light behind each one. */
const GLOW: Record<Thing, string> = {
  berry: "#ff6f7d", acorn: "#f0a04b", chili: "#ff6a3c", chamomile: "#7fd0a8", lucky_charm: "#8fd05f", honey: "#ffc23d", fizzy_pop: "#ff6fae", picnic: "#ff8a6b",
  acornhelm: "#e8a55a", teacosy: "#58c4b4", chiliscarf: "#ff5f4c", berrypack: "#8ccf5a", starboots: "#7d9bff",
};
const inWords = ({ team, energy }: (typeof PANTRY_SNACKS)[SnackKind]) => (team ? `+${energy} energy for your three` : energy >= MAX_ENERGY ? "All their energy back" : `+${energy} energy`);

/** `got` goes up by one each time one is bought, and `news` says how it went. */
export function ItemOpen({ id, have, team, got, news, onGet, onClose }: { id: Thing; have: number; team: Fini[]; got: number; news: string; onGet: () => void; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), { name, price } = thing(id);
  useEffect(() => { box.current?.showModal(); }, []);
  const fans = isGear(id) ? [] : team.filter((f) => favouriteFood(f.tokenId) === id).map(displayFiniName);

  return (
    <dialog ref={box} className="item-open" aria-label={name} style={{ ["--glow" as string]: GLOW[id] }} onClose={onClose} onClick={(ev) => { if (ev.target === ev.currentTarget) box.current?.close(); }}>
      <div className="item-open__in">
        <div className="item-open__stage">
          <ArenaErrorBoundary fallback={<ItemIcon id={id} />}><Suspense fallback={null}><ItemScene id={id} pop={got} glow={GLOW[id]} /></Suspense></ArenaErrorBoundary>
        </div>
        <div className="item-open__side">
          <h2>{name}</h2>
          {isGear(id) ? <GearDoes id={id} /> : <p className="item-open__effect">{inWords(PANTRY_SNACKS[id])}</p>}
          <p className="item-open__about">{isGear(id) ? `Lasts one battle cup or ${GEAR_RACES} races.` : PANTRY_SNACKS[id].blurb}{fans.length > 0 && ` ${fans.join(" and ")} ${fans.length > 1 ? "love" : "loves"} it.`}</p>
          <Price name={name} price={price} onGet={onGet}><span>Get one</span></Price>
          <p className="item-open__have" role="status">{news && `${news} `}{have ? `You have ${have}.` : "You have none."}</p>
        </div>
        <button type="button" className="item-open__shut" aria-label="Put it back" onClick={() => box.current?.close()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
      </div>
    </dialog>
  );
}
