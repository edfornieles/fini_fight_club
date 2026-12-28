/** On a card out of the binder: a place in your three for whoever is on it. */
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { roster, type Fini } from "../../game/run/roster";
import { useMoveIn } from "../../hooks/useMoveIn";
import { speakCute } from "../../lib/finiBabble";
import { useAccount } from "../../state/accountStore";
import { useDojoCareer } from "../../state/dojoStore";
import { displayFiniName } from "../../state/finiNamesStore";
import { levelFromXp } from "../../state/finiRecords";
import { useTeamStore } from "../../state/teamStore";
import { FiniCard } from "./FiniCard";

export function JoinTeam({ fini }: { fini: Fini }) {
  const starters = useAccount((s) => s.starters) ?? [], team = useTeamStore((s) => s.teamName), xp = useDojoCareer((s) => s.xpByToken);
  const { waiting, unreachable, moveIn } = useMoveIn();
  const [asking, setAsking] = useState(false), [failed, setFailed] = useState(false), [left, setLeft] = useState<Fini | null>(null);
  const top = useRef<HTMLHeadingElement>(null), id = fini.tokenId, name = displayFiniName(fini), inTeam = starters.includes(id);
  useEffect(() => { 
    if (!asking && !left) return;
    top.current?.focus({ preventScroll: true }); // the button that was pressed is gone
    top.current?.parentElement?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [asking, left]);

  async function swap(out: Fini) {
    if (waiting) return;
    setFailed(false);
    if (!(await moveIn(out.tokenId, id))) return setFailed(true);
    setAsking(false); setLeft(out);
    speakCute("Yes! I'm in!", id, "happy");
  }

  if (inTeam)
    return (
      <div className="join-team">
        <h2 ref={top} tabIndex={-1} role={left ? "status" : undefined} data-new={left ? "" : undefined}>{left ? `${name} is in ${team}!` : `In ${team}`}</h2>
        {left && <p>{displayFiniName(left)} is back in the binder and keeps everything they've earned.</p>}
        <Link className="fb-button" to="/start">See them in {team}</Link>
        {!left && <Link className="fb-button is-quiet" to={`/start?move=${id}`}>Give their place to someone</Link>}
      </div>
    );
  if (!asking) return <div className="join-team"><button type="button" className="fb-button" onClick={() => setAsking(true)}>Add to {team}</button></div>;
  return (
    <div className="join-team">
      <h2 ref={top} tabIndex={-1}>Who makes room?</h2>
      {(failed || unreachable) && <p role="alert">{failed ? "That didn't go through. Try again in a moment." : "We can't reach your collection right now, so nobody can move in yet."}</p>}
      <ul aria-busy={waiting}>
        {starters.flatMap((s) => roster.find((f) => f.tokenId === s) ?? []).map((f) => (
          <li key={f.tokenId}><button type="button" aria-disabled={waiting} aria-label={`${displayFiniName(f)} makes room for ${name}`} onClick={() => void swap(f)}><FiniCard fini={f} level={levelFromXp(xp[f.tokenId] ?? 0)} /></button></li>
        ))}
      </ul>
      <button type="button" className="join-team__no" onClick={() => setAsking(false)}>Leave them as they are</button>
    </div>
  );
}
