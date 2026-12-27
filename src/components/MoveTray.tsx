/** Who could move in, on a shelf along the bottom of My Guys. */
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { roster, type Fini } from "../game/run/roster";
import { useAccount } from "../state/accountStore";
import { useDojoCareer } from "../state/dojoStore";
import { useEnergy } from "../state/energyStore";
import { displayFiniName } from "../state/finiNamesStore";
import { levelFromXp } from "../state/finiRecords";
import { sendTrade, useTradeMat } from "../state/tradeMat";
import { FiniCard } from "./cards/FiniCard";

const byId = new Map(roster.map((f) => [f.tokenId, f]));
/** Pressing another of the three in the room changes who it is about. */
export function MoveTray({ who, onMoved, onClose }: { who: Fini; onMoved: (id: number) => void; onClose: () => void }) {
  const bench = useAccount((s) => s.bench), swapHere = useAccount((s) => s.swapWithBench), career = useDojoCareer(), mat = useTradeMat(), energyOf = useEnergy((s) => s.energyOf);
  const [failed, setFailed] = useState(false), top = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const before = document.activeElement;
    top.current?.focus({ preventScroll: true });
    return () => { if (before instanceof HTMLElement) before.focus({ preventScroll: true }); };
  }, []);
  const waiting = mat.online && (mat.busy || !mat.ready), level = (id: number) => levelFromXp(career.xpByToken[id] ?? 0);
  // The order stays put while cards are swapped in and out.
  const others = bench.flatMap((id) => byId.get(id) ?? []);
  async function moveIn(id: number) {
    if (waiting) return;
    setFailed(false);
    if (!mat.online) swapHere(who.tokenId, id);
    else if (!(await sendTrade({ action: "swap", giving: who.tokenId, wanted: id }))) return setFailed(true);
    onMoved(id);
  }
  return (
    <section className="guys-tray" role="dialog" aria-labelledby="move-in" onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <header><h2 ref={top} id="move-in" tabIndex={-1}>Who moves in for {displayFiniName(who)}?</h2><button type="button" className="fb-button is-over" onClick={onClose}>Done</button></header>
      {(failed || (mat.online && !mat.ready && mat.error)) && <p role="alert">{failed ? "That didn't go through. Try again in a moment." : "We can't reach your collection right now, so nobody can move in yet."}</p>}
      {others.length ? (
        <ul className="guys-others" aria-busy={waiting}>
          {others.map((f) => <li key={f.tokenId}><button type="button" aria-disabled={waiting} aria-label={`${displayFiniName(f)} moves in, level ${level(f.tokenId)}`} onClick={() => void moveIn(f.tokenId)}><FiniCard fini={f} level={level(f.tokenId)} />{!energyOf(f.tokenId) && <small>Tired too</small>}</button></li>)}
        </ul>
      ) : <p>Everyone you have already lives here. <Link to="/collection">Packs bring more</Link>.</p>}
    </section>
  );
}
