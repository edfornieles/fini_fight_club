/** The new special that is here this month: its card, how long is left, and the two ways to get it. */
import { useEffect, useRef, useState } from "react";
import type { Fini } from "../../game/run/roster";
import { adopt, type Visitor as Dates } from "../../state/visitors";
import { SignInDialog } from "../SignInDialog";
import { FiniCard } from "./FiniCard";
import "./visitor.css";

const DAY = 86_400_000;
/** The last day it can be had, such as "31 January". The database counts days in UTC. */
export const lastDay = (v: Dates) => new Date(Date.parse(v.closes) - 1).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
const left = (v: Dates, now: number) => {
  const ms = Date.parse(v.closes) - now, days = Math.floor(ms / DAY), hours = Math.max(1, Math.ceil(ms / 3_600_000));
  return days > 1 ? `${days} days left` : hours > 1 ? `${hours} hours left` : "Last hour";
};
const number = (n: number) => n.toLocaleString("en-GB");

export function Visitor({ visitor, fini, have, stars, signed }: { visitor: Dates; fini: Fini; have: boolean; stars: number; signed: boolean }) {
  const box = useRef<HTMLElement>(null), [sure, setSure] = useState(false), [busy, setBusy] = useState(false), [wrong, setWrong] = useState(""), [signing, setSigning] = useState(false);
  const short = visitor.price - stars;
  // The dates arrive after the page does, so a link to here has to be followed by hand.
  useEffect(() => { if (location.hash === "#special") box.current?.scrollIntoView(); }, []);
  async function bring() {
    setBusy(true); setWrong("");
    const problem = await adopt(fini.tokenId);
    setBusy(false); setSure(false);
    if (problem) setWrong(problem);
  }
  return (
    <section id="special" ref={box} className={`visitor${have ? " is-home" : ""}`} aria-label={fini.name}>
      <div className="visitor__card"><FiniCard fini={fini} tilt alive /></div>
      <div className="visitor__words">
        <p className="visitor__left">{left(visitor, Date.now())}</p>
        <h2>{have ? `${fini.name} is yours` : `${fini.name} leaves on ${lastDay(visitor)}`}</h2>
        {have ? <p>Yours to keep. After {lastDay(visitor)} the only way for anyone else to get one is a swap.</p>
          : <p>He's in 5 of every 100 packs until then. Or bring him home for certain with Stars. After that, only a swap will do it.</p>}
        {!have && (!signed ? <button type="button" className="fb-button" onClick={() => setSigning(true)}>Log in to bring him home</button>
          : short > 0 ? (
            <div className="visitor__saving">
              <div role="progressbar" aria-label={`Stars towards ${fini.name}`} aria-valuemin={0} aria-valuemax={visitor.price} aria-valuenow={stars}><i style={{ width: `${(stars / visitor.price) * 100}%` }} /></div>
              <p><b>{number(stars)}</b> of {number(visitor.price)} Stars</p>
            </div>
          ) : sure ? (
            <div className="visitor__sure" role="group" aria-label="Are you sure?">
              <button type="button" className="fb-button" disabled={busy} onClick={() => void bring()}>{busy ? "He's on his way" : `Yes, spend ${number(visitor.price)}`}</button>
              {!busy && <button type="button" className="fb-button is-quiet" onClick={() => setSure(false)}>Not yet</button>}
            </div>
          ) : <button type="button" className="fb-button" onClick={() => setSure(true)}>Bring him home for {number(visitor.price)} Stars</button>)}
        {wrong && <p role="alert">{wrong}</p>}
      </div>
      {signing && <SignInDialog why={`Log in and ${fini.name} has a place to stay. It's free.`} onClose={() => setSigning(false)} />}
    </section>
  );
}
