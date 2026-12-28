/** Who could move in, on a shelf along the bottom of My Guys. */
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMoveIn } from "../hooks/useMoveIn";
import { roster, type Fini } from "../game/run/roster";
import { useAccount } from "../state/accountStore";
import { useDojoCareer } from "../state/dojoStore";
import { useEnergy } from "../state/energyStore";
import { displayFiniName } from "../state/finiNamesStore";
import { levelFromXp } from "../state/finiRecords";
import { FiniCard } from "./cards/FiniCard";

const byId = new Map(roster.map((f) => [f.tokenId, f]));
/** Pressing another of the three in the room changes who it is about. */
export function MoveTray({ who, coming, team, onMoved, onClose }: { who: Fini; /** They want a place, and one of `team` has to make room. */ coming?: Fini; team: Fini[]; onMoved: (id: number) => void; onClose: () => void }) {
  const bench = useAccount((s) => s.bench), career = useDojoCareer(), { waiting, unreachable, moveIn } = useMoveIn(), energyOf = useEnergy((s) => s.energyOf);
  const [failed, setFailed] = useState(false), top = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const before = document.activeElement;
    top.current?.focus({ preventScroll: true });
    return () => { if (before instanceof HTMLElement) before.focus({ preventScroll: true }); };
  }, []);
  const level = (id: number) => levelFromXp(career.xpByToken[id] ?? 0);
  // The order stays put while cards are swapped in and out.
  const others = coming ? team : bench.flatMap((id) => byId.get(id) ?? []);
  async function choose(id: number) {
    if (waiting) return;
    setFailed(false);
    if (!(await (coming ? moveIn(id, coming.tokenId) : moveIn(who.tokenId, id)))) return setFailed(true);
    onMoved(coming?.tokenId ?? id);
  }
  return (
    <section className="guys-tray" role="dialog" aria-labelledby="move-in" onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <header><h2 ref={top} id="move-in" tabIndex={-1}>{coming ? `Who makes room for ${displayFiniName(coming)}?` : `Who moves in for ${displayFiniName(who)}?`}</h2><button type="button" className="fb-button is-over" onClick={onClose}>Done</button></header>
      {(failed || unreachable) && <p role="alert">{failed ? "That didn't go through. Try again in a moment." : "We can't reach your collection right now, so nobody can move in yet."}</p>}
      {others.length ? (
        <ul className="guys-others" aria-busy={waiting}>
          {others.map((f) => <li key={f.tokenId}><button type="button" aria-disabled={waiting} aria-label={coming ? `${displayFiniName(f)} makes room for ${displayFiniName(coming)}` : `${displayFiniName(f)} moves in, level ${level(f.tokenId)}`} onClick={() => void choose(f.tokenId)}><FiniCard fini={f} level={level(f.tokenId)} />{!coming && !energyOf(f.tokenId) && <small>Tired too</small>}</button></li>)}
        </ul>
      ) : <p>Everyone you have already lives here. <Link to="/collection">Packs bring more</Link>.</p>}
    </section>
  );
}
