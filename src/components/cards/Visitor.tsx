/** The new special that is in packs this month: its card and how long is left. Packs are the only way to find one. */
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { Fini } from "../../game/run/roster";
import type { Visitor as Dates } from "../../state/visitors";
import { countHoney } from "../../lib/honeyCount";
import { HONEY_PATH } from "../../lib/honeyTrap";
import { SignInDialog } from "../SignInDialog";
import { lastDay, left } from "../../state/visitorWords";
import { FiniCard } from "./FiniCard";
import "./visitor.css";

/** Down the page to the next pack. */
function toPack() {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById("next-pack")?.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
}

export function Visitor({ visitor, fini, have, signed }: { visitor: Dates; fini: Fini; have: boolean; signed: boolean }) {
  const box = useRef<HTMLElement>(null), [signing, setSigning] = useState(false), until = lastDay(visitor);
  // The dates arrive after the page does, so a link to here has to be followed by hand.
  useEffect(() => { if (location.hash === "#special") box.current?.scrollIntoView(); }, []);
  return (
    <section id="special" ref={box} className="visitor" aria-label={fini.name}>
      <div className="visitor__card"><FiniCard fini={fini} tilt alive /></div>
      <div className="visitor__words">
        <p className="visitor__left">{left(visitor, Date.now())}</p>
        <h2>{have ? `You found ${fini.name}` : `${fini.name} is in packs until ${until}`}</h2>
        {have ? <p>Yours to keep. After {until} he won't be in packs again.</p>
          : <p>He turns up in about 1 pack in 10, so the more you play, the better your chances. After {until}, only a swap will do it.</p>}
        {/* Packs opened on the device never have him: only the server deals visitors. */}
        {!have && !signed && <p>You need to be logged in to find him.</p>}
        {!have && <div className="visitor__do">
          <button type="button" className="fb-button" onClick={toPack}>Get {fini.name}</button>
          {!signed && <button type="button" className="fb-button fb-button--light" onClick={() => setSigning(true)}>Log in</button>}
        </div>}
      </div>
      {signing && <SignInDialog why={`Log in and ${fini.name} could be in your next pack. It's free.`} onClose={() => setSigning(false)} />}
    </section>
  );
}

/** Two who come together. While someone has only one of them, the next special they find is always the other. */
export function PairVisitor({ visitor, finis, have, signed }: { visitor: Dates; finis: Fini[]; have: ReadonlySet<number>; signed: boolean }) {
  const box = useRef<HTMLElement>(null), [signing, setSigning] = useState(false), until = lastDay(visitor);
  const found = finis.filter((f) => have.has(f.tokenId)), missing = finis.filter((f) => !have.has(f.tokenId)), names = (all: Fini[]) => all.map((f) => f.name).join(" and ");
  useEffect(() => { if (location.hash === "#special") box.current?.scrollIntoView(); }, []);
  return (
    <section id="special" ref={box} className="visitor visitor--pair" aria-label={names(finis)}>
      <div className="visitor__card">{finis.map((f) => <FiniCard key={f.tokenId} fini={f} tilt alive />)}</div>
      <div className="visitor__words">
        <p className="visitor__left">{left(visitor, Date.now())}</p>
        <h2>{!missing.length ? "You found them both" : found.length ? `You found ${names(found)}` : `${names(finis)} are in packs until ${until}`}</h2>
        {!missing.length ? <p>Yours to keep. After {until} they won't be in packs again.</p>
          : <p>{found.length ? `${names(missing)} is still out there. ` : ""}One of them turns up in about 1 pack in 10. After {until}, only a swap will do it.</p>}
        {!!missing.length && !signed && <p>You need to be logged in to find them.</p>}
        <div className="visitor__do">
          {!!missing.length && <button type="button" className="fb-button" onClick={toPack}>Open a pack</button>}
          <Link className="fb-button fb-button--light" to={HONEY_PATH} onClick={() => countHoney("press")}>Play Honey Trap (16+)</Link>
          {!!missing.length && !signed && <button type="button" className="fb-button fb-button--light" onClick={() => setSigning(true)}>Log in</button>}
        </div>
      </div>
      {signing && <SignInDialog why={`Log in and ${names(missing.slice(0, 1))} could be in your next pack. It's free.`} onClose={() => setSigning(false)} />}
    </section>
  );
}
