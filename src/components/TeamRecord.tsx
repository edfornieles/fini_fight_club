/** Under the room: the three of them as cards, then the battles behind them. How each one is doing is beside its open card. */
import { useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { formatWait, MAX_ENERGY, msToNext } from "../game/energy";
import { FAVES, SNACKS, SOUVENIRS } from "../game/dojo";
import type { Fini } from "../game/run/roster";
import { moodSourceById } from "../lib/moodSources";
import { useBestBud } from "../state/bestBud";
import { bondTitle, recordFor, useDojoCareer, type FiniRecord } from "../state/dojoStore";
import { useEnergy } from "../state/energyStore";
import { displayFiniName } from "../state/finiNamesStore";
import { levelFromXp } from "../state/finiRecords";
import { useTeamStore } from "../state/teamStore";
import { useMoodLinks } from "../state/moodLinkStore";
import { CardOpen } from "./cards/CardOpen";
import { FiniCard } from "./cards/FiniCard";
import { ItemIcon } from "./ItemIcon";
import "./notebook.css";

export function TeamRecord({ team }: { team: Fini[] }) {
  const career = useDojoCareer(), energy = useEnergy();
  const bestBud = useBestBud((s) => s.bestBud);
  const links = useMoodLinks((s) => s.linksByToken);
  const records = team.map((f) => recordFor(career, f.tokenId));
  const history = (career.history ?? []).filter((h) => team.some((f) => h.ids.includes(f.tokenId)));
  const nameOf = (id: number) => { const f = team.find((x) => x.tokenId === id); return f ? displayFiniName(f) : "A friend"; };
  const [openId, setOpenId] = useState<number | null>(null);
  const at = team.findIndex((f) => f.tokenId === openId), open = team[at];
  const level = (f: Fini) => levelFromXp(career.xpByToken[String(f.tokenId)] ?? 0);
  const played = career.matchesWon + career.matchesLost;

  /** The one thing each is known for in this team. */
  const known = (r: FiniRecord, i: number) => {
    if (!r.fought) return history.length ? "Hasn't been in a battle yet. Try putting them first." : "Waiting for a first battle.";
    const most = (k: keyof FiniRecord) => r[k] > 0 && records.every((o, j) => j === i || o[k] < r[k]);
    if (most("knockouts")) return "Most knockouts in the team.";
    if (most("best")) return `Hits the hardest: ${r.best} in one go.`;
    if (most("megas")) return "Goes mega more than anyone.";
    if (!r.fainted) return "Never been knocked out.";
    return r.won ? `Won ${r.won} of ${r.fought} battles.` : "Still looking for a first win.";
  };

  const about = (f: Fini, i: number) => {
    const r = records[i], left = energy.energyOf(f.tokenId), snack = SNACKS[FAVES[f.family]?.item];
    const link = links[String(f.tokenId)], source = link && moodSourceById(link.sourceId);
    return (
      <>
        <p>{f.tokenId === bestBud ? "Your favourite. " : ""}{known(r, i)}</p>
        <dl className="guys-doing">
          <div>
            <dt>Energy</dt>
            <dd>
              <span className="guys-energy" role="img" aria-label={`${left} of ${MAX_ENERGY}`}>{Array.from({ length: MAX_ENERGY }, (_, n) => <i key={n} className={n < left ? "is-on" : ""} />)}</span>
              {left === 0 && <small>Asleep. Up in {formatWait(msToNext(energy.energy[f.tokenId], Date.now()))}</small>}
            </dd>
          </div>
          <div><dt>Battles won</dt><dd>{r.fought ? `${r.won} of ${r.fought}` : "None yet"}</dd></div>
          {r.knockouts > 0 && <div><dt>Knockouts</dt><dd>{r.knockouts}</dd></div>}
          <div><dt>You two</dt><dd>{bondTitle(career.bonds[f.tokenId] ?? 0)}</dd></div>
          {snack && <div><dt>Loves</dt><dd><ItemIcon id={snack.id} /> {snack.name}</dd></div>}
          <div><dt>Linked to</dt><dd><Link to={`/meet?link=${f.tokenId}`}>{source ? Object.values(link.config)[0]?.trim() || source.label : "Nothing yet. Link them"}</Link></dd></div>
        </dl>
        <Link className="fb-button fb-button--light" to={`/fini/${f.tokenId}`}>Go to {displayFiniName(f)}</Link>
      </>
    );
  };

  return (
    <div className="guys-record">
      <section aria-label="Your three">
        <ul className="guys-three">
          {team.map((f) => <li key={f.tokenId}><button type="button" aria-label={`Open ${displayFiniName(f)}'s card`} onClick={() => setOpenId(f.tokenId)}><FiniCard fini={f} level={level(f)} /></button></li>)}
        </ul>
      </section>
      {open && (
        <CardOpen slot={{ fini: open, have: true, level: level(open) }} onStep={(by) => setOpenId(team[(at + by + team.length) % team.length].tokenId)} onClose={() => setOpenId(null)}>
          {about(open, at)}
        </CardOpen>
      )}

      <Notebook>
        <p className="guys-book__sum">{played ? `${career.matchesWon} won, ${career.matchesLost} lost. ` : ""}{career.cupsWon ? `${career.cupsWon} ${career.cupsWon === 1 ? "cup" : "cups"} so far.` : played ? "No cup yet. It'll come." : "Nothing written down yet. Someone has to win something first."}</p>
        {history.length > 0 && (
          <ol>
            {history.slice(0, 6).map((h) => (
              <li key={h.at}>
                <b className={`is-${h.outcome}`}>{h.outcome === "you" ? "Won" : h.outcome === "them" ? "Lost" : "Draw"}</b>
                <span>{h.rival}</span>
                <small>Round {h.round}. {nameOf(h.star)} stood out.</small>
              </li>
            ))}
          </ol>
        )}
      </Notebook>

      <section className="guys-shelf">
        <h2>Souvenirs</h2>
        <p>{career.souvenirs.length} of {SOUVENIRS.length}, from winning cups.</p>
        <ul>{SOUVENIRS.map((s) => { const got = career.souvenirs.includes(s.id); return <li key={s.id} className={got ? "is-got" : ""}>{s.label}{!got && <span className="sr-only"> (not yet)</span>}</li>; })}</ul>
      </section>
    </div>
  );
}

/** An old exercise book with the team's name on the first line. Press the name to write another: it keeps what you wrote when you leave it. */
function Notebook({ children }: { children: ReactNode }) {
  const { teamName, setTeamName } = useTeamStore(), [typing, setTyping] = useState(false), drop = useRef(false);
  return (
    <section className="guys-book" aria-label={`${teamName}'s notebook`}>
      <div className="guys-book__page">
        {!typing ? (
          <h2><button type="button" aria-label={`${teamName}. Change the team's name`} onClick={() => { drop.current = false; setTyping(true); }}>{teamName}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4.500 19.500 5.600 15 16 4.600a1.900 1.900 0 0 1 2.700 0l.7.7a1.900 1.900 0 0 1 0 2.700L9 18.400ZM14 6.600l3.400 3.400" /></svg>
          </button></h2>
        ) : (
          <h2><input autoFocus defaultValue={teamName} maxLength={28} aria-label="Team name" autoComplete="off" enterKeyHint="done" onFocus={(e) => e.target.select()}
            onKeyDown={(e) => { if (e.key === "Escape") drop.current = true; if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur(); }}
            onBlur={(e) => { if (!drop.current) setTeamName(e.target.value); setTyping(false); }} /></h2>
        )}
        {children}
      </div>
    </section>
  );
}
