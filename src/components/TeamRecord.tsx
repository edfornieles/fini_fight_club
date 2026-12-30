/** Under the room: the games beside the three of them as cards, then the battles behind them and what they brought home. How each one is doing is beside its open card. */
import { useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { formatWait, MAX_ENERGY, msToNext } from "../game/energy";
import { FAVES, SNACKS } from "../game/dojo";
import { courses } from "../game/rally/course";
import { clock } from "../game/rally/race";
import type { Fini } from "../game/run/roster";
import { moodSourceById } from "../lib/moodSources";
import { useBestBud } from "../state/bestBud";
import { bondTitle, recordFor, useDojoCareer, type FiniRecord } from "../state/dojoStore";
import { useEnergy } from "../state/energyStore";
import { displayFiniName } from "../state/finiNamesStore";
import { levelFromXp } from "../state/finiRecords";
import { useTeamStore } from "../state/teamStore";
import { useMoodLinks } from "../state/moodLinkStore";
import { fixedLink } from "../world/fixedLinks";
import { CardOpen } from "./cards/CardOpen";
import { FiniCard } from "./cards/FiniCard";
import { ItemIcon } from "./ItemIcon";
import { TeamShelf, useRaceWins } from "./TeamShelf";
import "./notebook.css";

const PLACE = ["1st", "2nd", "3rd", "4th", "5th"];

export function TeamRecord({ team, games }: { team: Fini[]; games: ReactNode }) {
  const career = useDojoCareer(), energy = useEnergy();
  const bestBud = useBestBud((s) => s.bestBud);
  const links = useMoodLinks((s) => s.linksByToken);
  const records = team.map((f) => recordFor(career, f.tokenId));
  const history = (career.history ?? []).filter((h) => team.some((f) => h.ids.includes(f.tokenId)));
  const raced = (career.races ?? []).filter((r) => team.some((f) => f.tokenId === r.fini)), raceWins = useRaceWins();
  const nameOf = (id: number) => { const f = team.find((x) => x.tokenId === id); return f ? displayFiniName(f) : "A friend"; };
  const [openId, setOpenId] = useState<number | null>(null);
  const at = team.findIndex((f) => f.tokenId === openId), open = team[at];
  const level = (f: Fini) => levelFromXp(career.xpByToken[String(f.tokenId)] ?? 0);
  const played = career.matchesWon + career.matchesLost;
  /** The newest four lines of the notebook, battles and races together. */
  const lines = [
    ...history.map((h) => ({ at: h.at, how: h.outcome === "you" ? "Won" : h.outcome === "them" ? "Lost" : "Draw", won: h.outcome === "you", what: h.rival, more: `Round ${h.round}. ${nameOf(h.star)} stood out.` })),
    ...raced.map((r) => ({ at: r.at, how: PLACE[r.place - 1] ?? "", won: r.place === 1, what: courses[r.track].name, more: `${nameOf(r.fini)}, ${clock(r.time)}.` })),
  ].sort((a, b) => b.at - a.at).slice(0, 4);
  const sum = [
    played > 0 && `${career.matchesWon} won, ${career.matchesLost} lost.`,
    career.cupsWon > 0 ? `${career.cupsWon} ${career.cupsWon === 1 ? "cup" : "cups"} so far.` : played > 0 && "No cup yet. It'll come.",
    raceWins > 0 && `${raceWins} ${raceWins === 1 ? "race" : "races"} won.`,
  ].filter(Boolean).join(" ") || (lines.length ? "No wins yet. It'll come." : "Nothing written down yet. Someone has to win something first.");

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
    const link = fixedLink(f.tokenId) ?? links[String(f.tokenId)], source = link && moodSourceById(link.sourceId);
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
          <div><dt>Linked to</dt><dd><Link to={`/meet?link=${f.tokenId}`}>{source ? (link.config.name ?? link.config.what ?? Object.values(link.config)[0])?.trim() || source.label : "Nothing yet. Link them"}</Link></dd></div>
        </dl>
        <Link className="fb-button fb-button--light" to={`/fini/${f.tokenId}`}>Go to {displayFiniName(f)}</Link>
      </>
    );
  };

  return (
    <div className="guys-record">
      <div className="guys-under">
        {games}
        <section className="guys-cards" aria-label="Your three">
          <ul className="guys-three">
            {team.map((f) => <li key={f.tokenId}><button type="button" aria-label={`Open ${displayFiniName(f)}'s card`} onClick={() => setOpenId(f.tokenId)}><FiniCard fini={f} level={level(f)} /></button></li>)}
          </ul>
        </section>
      </div>
      {open && (
        <CardOpen slot={{ fini: open, have: true, level: level(open) }} onStep={(by) => setOpenId(team[(at + by + team.length) % team.length].tokenId)} onClose={() => setOpenId(null)}>
          {about(open, at)}
        </CardOpen>
      )}

      <div className="guys-kept">
        <Notebook>
          <p className="guys-book__sum">{sum}</p>
          {lines.length > 0 && (
            <ol>
              {lines.map((l) => (
                <li key={`${l.at} ${l.what}`}>
                  <b className={l.won ? "is-you" : ""}>{l.how}</b>
                  <span>{l.what}</span>
                  <small>{l.more}</small>
                </li>
              ))}
            </ol>
          )}
        </Notebook>
        <TeamShelf />
      </div>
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
