/** A Finiboo as a trading card. The same on every page and at any size: small ones keep the picture, the name and the numbers that matter. */
import { lazy, Suspense, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { Fini } from "../../game/run/roster";
import { asset } from "../../lib/assetUrl";
import { clanColor } from "../../lib/clanColor";
import { CUTE_FAMILY } from "../../lib/familyTheme";
import { rarityForFini, type RarityId } from "../../lib/packRarity";
import { displayFiniName } from "../../state/finiNamesStore";
import { ELEMENTS, elementsOf, powersOf, statsOf, wordsAbout, type Element } from "../../world/cards";
import { ItemIcon } from "../ItemIcon";
import { ElementIcon } from "./ElementIcon";
import { backdropUrl, foilUrl } from "./cardArt";
import "../../styles/finiboo.css";
import "./finiCard.css";

const Alive = lazy(() => import("./CardAlive"));
const EVERY = Object.keys(ELEMENTS) as Element[];
const ICONS: Record<string, string> = { bubble: "bubble", rainbow: "rainbow", crown: "crown" };

/** How rare it is, in one sign: a dot, a diamond, a star, two stars, a crown of three. */
const STAR = "M0-5 1.5-1.6 5-1.3 2.3 1 3.1 4.6 0 2.7-3.1 4.6-2.3 1-5-1.3-1.5-1.6Z";
const SIGNS: Record<RarityId, [path: string, at: number[]]> = { common: ["M-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0", [0]], uncommon: ["M0-5 4.4 0 0 5-4.4 0Z", [0]], rare: [STAR, [0]], ultra: [STAR, [-5.5, 5.5]], mythic: [STAR, [-11, 0, 11]] };
function RaritySign({ of }: { of: RarityId }) {
  const [path, at] = SIGNS[of], w = at.length * 11;
  return <svg className="fc__sign" viewBox={`${-w / 2} -5.5 ${w} 11`} style={{ aspectRatio: `${w} / 11` }} aria-hidden="true">{at.map((x) => <path key={x} d={path} transform={`translate(${x})`} />)}</svg>;
}

export const cardPicture = (tokenId: number) => asset(`/cards/${tokenId}.webp`);

export function FiniCard({ fini, level, back = false, tilt = false, alive = false }: {
  fini: Fini;
  /** Only its own person knows its level. */
  level?: number;
  /** Showing the back. */
  back?: boolean;
  /** Leans towards the pointer, and the light with it. */
  tilt?: boolean;
  /** The Finiboo moves. One at a time. */
  alive?: boolean;
}) {
  const rarity = rarityForFini(fini), own = elementsOf(fini), stats = statsOf(fini, rarity.id), name = displayFiniName(fini);
  const box = useRef<HTMLDivElement>(null);
  const [moving, setMoving] = useState(false);
  const look = useMemo(() => ({
    "--foil": foilUrl(), "--scene": backdropUrl(fini), "--theirs": clanColor(fini.clan), "--element": ELEMENTS[elementsOf(fini)[0]].color,
  }) as CSSProperties, [fini]);
  const lean = (e: PointerEvent) => {
    const b = box.current!, r = b.getBoundingClientRect();
    b.style.setProperty("--rx", String(Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1))));
    b.style.setProperty("--ry", String(Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1))));
  };
  const rest = () => { box.current!.style.removeProperty("--rx"); box.current!.style.removeProperty("--ry"); };

  return (
    <div ref={box} className={`fc${tilt ? " fc--tilt" : ""}${back ? " is-back" : ""}`} data-rarity={rarity.id} style={look} onPointerMove={tilt ? lean : undefined} onPointerLeave={tilt ? rest : undefined}>
      <div className="fc__body">
        <div className="fc__face" aria-hidden={back}>
          <div className="fc__sheet">
            <header>
              <h3>{name}</h3>
              <p className="fc__health"><span>Health</span> <b>{stats.health}</b></p>
              {own.map((e) => <ElementIcon key={e} of={e} />)}
            </header>
            <div className="fc__art">
              <i className="fc__light" />
              <img src={cardPicture(fini.tokenId)} alt="" draggable={false} loading="lazy" className={moving ? "is-out" : undefined} />
              {alive && <Suspense fallback={null}><Alive tokenId={fini.tokenId} onReady={() => setMoving(true)} /></Suspense>}
            </div>
            <p className="fc__kind"><span>{CUTE_FAMILY[fini.family].name}, {fini.clan}</span>{level !== undefined && <b>Level {level}</b>}</p>
            <ul className="fc__powers">
              {powersOf(fini, rarity.id).map((p) => (
                <li key={p.id}>{ICONS[p.id] ? <i className={`fc__special is-${p.id}`} /> : <ItemIcon id={p.id as "shell_up"} />}<p><b>{p.name}</b> {p.words}</p></li>
              ))}
            </ul>
            <dl className="fc__stats">
              {(["strength", "speed", "wits", "luck"] as const).map((k) => <div key={k}><dt>{k}</dt><dd>{stats[k]}</dd></div>)}
            </dl>
            <div className="fc__odds">
              <p>Strong against {ELEMENTS[own[0]].beats.map((e) => <ElementIcon key={e} of={e} />)}</p>
              <p>Weak to {EVERY.filter((e) => ELEMENTS[e].beats.includes(own[0])).map((e) => <ElementIcon key={e} of={e} />)}</p>
            </div>
            <p className="fc__words">{wordsAbout(fini)}</p>
            <footer><span className="fc__rarity">{rarity.label}</span><span className="fc__clan">{fini.clan}</span><span><span className="fc__number">{fini.tokenId} of 10,000</span><RaritySign of={rarity.id} /></span></footer>
          </div>
          <i className="fc__holo" />
        </div>
        <div className="fc__face fc__face--back" aria-hidden={!back}>
          <div className="fc__sheet"><img src="/finiboo-logo.svg" alt="Finiboo" /></div>
        </div>
      </div>
    </div>
  );
}
