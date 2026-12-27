/** What comes up from the bottom of My Guys: the games, the treats, and who lives here. */
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { MAX_ENERGY, PANTRY_SNACKS, type SnackKind } from "../game/energy";
import { roster, type Fini } from "../game/run/roster";
import { GAMES, type Game } from "../lib/games";
import { useAccount } from "../state/accountStore";
import { useDojoCareer } from "../state/dojoStore";
import { useEnergy } from "../state/energyStore";
import { displayFiniName } from "../state/finiNamesStore";
import { levelFromXp } from "../state/finiRecords";
import { useTeamStore } from "../state/teamStore";
import { sendTrade, useTradeMat } from "../state/tradeMat";
import { favouriteFood } from "../world/home";
import { FiniCard } from "./cards/FiniCard";
import { ItemIcon } from "./ItemIcon";

function Sheet({ title, shut = "Done", onClose, children }: { title: string; shut?: string; onClose: () => void; children: ReactNode }) {
  const top = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const before = document.activeElement;
    top.current?.focus({ preventScroll: true });
    return () => { if (before instanceof HTMLElement) before.focus({ preventScroll: true }); };
  }, []);
  return (
    <section className="guys-sheet" role="dialog" aria-label={title} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <header><h2 ref={top} tabIndex={-1}>{title}</h2><button type="button" className="fb-button" onClick={onClose}>{shut}</button></header>
      {children}
    </section>
  );
}
/** Which of the three it is about. Pressing one in the room does the same. */
function Whom({ team, who, onWho }: { team: Fini[]; who: Fini; onWho: (id: number) => void }) {
  return <div className="guys-whom" role="group" aria-label="Which one">{team.map((f) => <button key={f.tokenId} type="button" aria-pressed={f === who} onClick={() => onWho(f.tokenId)}>{displayFiniName(f)}</button>)}</div>;
}

export function GamesSheet({ onGo, onClose }: { onGo: (g: Game) => void; onClose: () => void }) {
  const go = (g: Game) => (e: MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); onGo(g); };
  return (
    <Sheet title="What are we playing?" shut="Close" onClose={onClose}>
      <ul className="guys-games">
        {GAMES.map((g) => (
          <li key={g.to}><Link to={g.to} onClick={go(g)}>
            <span style={{ background: g.colour }}><img src={g.picture} alt="" /></span>
            <b>{g.name}</b><small>{g.line}</small>
          </Link></li>
        ))}
      </ul>
    </Sheet>
  );
}

export function FeedSheet({ team, who, note, busy, onWho, onFeed, onClose }: { team: Fini[]; who: Fini; note: string | null; busy: boolean; onWho: (id: number) => void; onFeed: (kind: SnackKind) => void; onClose: () => void }) {
  const { pantry, energyOf } = useEnergy();
  const kinds = (Object.keys(PANTRY_SNACKS) as SnackKind[]).filter((k) => (pantry[k] ?? 0) > 0);
  const name = displayFiniName(who), left = energyOf(who.tokenId);
  return (
    <Sheet title={`Feed ${name}`} onClose={onClose}>
      <Whom team={team} who={who} onWho={onWho} />
      <p role="status">{note ?? (left >= MAX_ENERGY ? `${name} has full energy, but never says no.` : `Energy ${left} of ${MAX_ENERGY}.`)}</p>
      {kinds.length ? (
        <ul className="guys-treats">
          {kinds.map((k) => (
            <li key={k}><button type="button" disabled={busy} onClick={() => onFeed(k)}>
              <ItemIcon id={k} /><b>{PANTRY_SNACKS[k].name}</b>
              <small>{k === favouriteFood(who.tokenId) ? "Their favourite" : PANTRY_SNACKS[k].team ? `Energy +${PANTRY_SNACKS[k].energy} for all three` : `Energy +${PANTRY_SNACKS[k].energy}`}</small>
              <i>{pantry[k]}</i>
            </button></li>
          ))}
        </ul>
      ) : <p>Nothing left to eat. Win a battle, or <Link to="/pantry">look in the Pantry</Link>.</p>}
    </Sheet>
  );
}

const byId = new Map(roster.map((f) => [f.tokenId, f]));
export function MoveSheet({ team, who, onWho, onMoved, onRename, onClose }: { team: Fini[]; who: Fini; onWho: (id: number) => void; onMoved: (id: number) => void; onRename: () => void; onClose: () => void }) {
  const bench = useAccount((s) => s.bench), swapHere = useAccount((s) => s.swapWithBench), career = useDojoCareer(), mat = useTradeMat();
  const [failed, setFailed] = useState(false);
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
    <Sheet title={`Who moves in for ${displayFiniName(who)}?`} onClose={onClose}>
      <div className="guys-sheet__row"><Whom team={team} who={who} onWho={onWho} /><button type="button" className="guys-link" onClick={onRename}>Rename the room</button></div>
      {(failed || (mat.online && !mat.ready && mat.error)) && <p role="alert">{failed ? "That didn't go through. Try again in a moment." : "We can't reach your collection right now, so nobody can move in yet."}</p>}
      {others.length ? (
        <ul className="guys-others" aria-busy={waiting}>
          {others.map((f) => <li key={f.tokenId}><button type="button" aria-disabled={waiting} aria-label={`${displayFiniName(f)} moves in, level ${level(f.tokenId)}`} onClick={() => void moveIn(f.tokenId)}><FiniCard fini={f} level={level(f.tokenId)} /></button></li>)}
        </ul>
      ) : <p>Everyone you have already lives here. <Link to="/collection">Packs bring more</Link>.</p>}
    </Sheet>
  );
}

export function NameSheet({ onBanner, onClose }: { onBanner?: () => void; onClose: () => void }) {
  const { teamName, setTeamName } = useTeamStore(), [draft, setDraft] = useState(teamName);
  return (
    <Sheet title="What's it called?" shut="Close" onClose={onClose}>
      <form className="guys-name" onSubmit={(e) => { e.preventDefault(); setTeamName(draft); onClose(); }}>
        <input value={draft} maxLength={28} aria-label="Name of the room" onChange={(e) => setDraft(e.target.value)} />
        <button className="fb-button">Save</button>
      </form>
      {onBanner && <button type="button" className="guys-link" onClick={onBanner}>Change the banner</button>}
    </Sheet>
  );
}
