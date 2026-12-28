/** The new special that is in packs this month: its card and how long is left. Packs are the only way to find one. */
import { useEffect, useRef, useState } from "react";
import type { Fini } from "../../game/run/roster";
import type { Visitor as Dates } from "../../state/visitors";
import { SignInDialog } from "../SignInDialog";
import { FiniCard } from "./FiniCard";
import "./visitor.css";

const DAY = 86_400_000;
/** The last day it can be found, such as "31 January". The database counts days in UTC. */
export const lastDay = (v: Dates) => new Date(Date.parse(v.closes) - 1).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
const left = (v: Dates, now: number) => {
  const ms = Date.parse(v.closes) - now, days = Math.floor(ms / DAY), hours = Math.max(1, Math.ceil(ms / 3_600_000));
  return days > 1 ? `${days} days left` : hours > 1 ? `${hours} hours left` : "Last hour";
};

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
          : <p>He turns up in about 1 pack in 100, so the more you play, the better your chances. After {until}, only a swap will do it.</p>}
        {/* Packs opened on the device never have him: only the server deals visitors. */}
        {!have && !signed && <><p>You need to be logged in to find him.</p><button type="button" className="fb-button" onClick={() => setSigning(true)}>Log in</button></>}
      </div>
      {signing && <SignInDialog why={`Log in and ${fini.name} could be in your next pack. It's free.`} onClose={() => setSigning(false)} />}
    </section>
  );
}
