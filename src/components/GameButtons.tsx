/** Under the room: a picture to press for every game. Nobody plays on no energy: rest brings one back every hour, a treat brings back more. */
import type { CSSProperties, MouseEvent } from "react";
import { Link } from "react-router-dom";
import { formatWait, msToNext } from "../game/energy";
import type { Fini } from "../game/run/roster";
import { GAMES, type Game } from "../lib/games";
import { useAccount } from "../state/accountStore";
import { useEnergy } from "../state/energyStore";
import { displayFiniName } from "../state/finiNamesStore";

export function GameButtons({ team, onGo, onFeed, onMove }: { team: Fini[]; onGo: (g: Game) => void; onFeed: (id: number) => void; onMove: (id: number) => void }) {
  const { energy, energyOf } = useEnergy(), rested = useAccount((s) => s.bench).some((id) => energyOf(id) > 0);
  const tired = team.filter((f) => !energyOf(f.tokenId)), first = tired[0], name = first && displayFiniName(first);
  const shut = (g: Game) => !g.free && (g.all ? tired.length > 0 : tired.length === team.length);
  const go = (g: Game) => (e: MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); onGo(g); };
  const inside = (g: Game, line: string) => <>{g.Moving && !shut(g) ? <span className="guys-game__art"><g.Moving /></span> : <img className="guys-game__art" src={g.picture} alt="" />}<b>{g.name}</b><small>{line}</small></>;
  const rays = (g: Game) => ({ "--ray": g.colours[0], "--ray2": g.colours[1] }) as CSSProperties;
  return (
    <section className="guys-play" aria-label="Games">
      {first && (
        <div className="guys-tired" role="status">
          <p>{name} is too tired to play. Up in {formatWait(msToNext(energy[first.tokenId], Date.now()))}, or sooner with a treat.</p>
          <button type="button" className="fb-button" onClick={() => onFeed(first.tokenId)}>Feed {name}</button>
          {rested && <button type="button" className="guys-link" onClick={() => onMove(first.tokenId)}>Let someone else play</button>}
        </div>
      )}
      <ul className="guys-games">
        {GAMES.map((g) => (
          <li key={g.to} style={rays(g)}>
            {shut(g) ? <div className="guys-game is-shut">{inside(g, g.all ? "Needs all three awake." : "Needs someone awake.")}</div>
              : <Link className="guys-game" to={g.to} onClick={go(g)}>{inside(g, g.line)}</Link>}
          </li>
        ))}
      </ul>
    </section>
  );
}
