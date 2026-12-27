/** How the team is doing: each Finiboo on the colour its clan was painted on, then the battles behind it. */
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { formatWait, MAX_ENERGY, msToNext } from "../game/energy";
import { FAVES, SNACKS, SOUVENIRS, TOTAL_ROUNDS } from "../game/dojo";
import { ROLE_META } from "../game/familyRoles";
import type { Fini } from "../game/run/roster";
import { clanColor } from "../lib/clanColor";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { moodSourceById } from "../lib/moodSources";
import { useBestBud } from "../state/bestBud";
import { bondTitle, recordFor, useDojoCareer, type FiniRecord } from "../state/dojoStore";
import { useEnergy } from "../state/energyStore";
import { displayFiniName } from "../state/finiNamesStore";
import { levelFromXp } from "../state/finiRecords";
import { useMoodLinks } from "../state/moodLinkStore";
import { Fini3DPreview } from "./Fini3DPreview";
import { ItemIcon } from "./ItemIcon";

export function TeamRecord({ team }: { team: Fini[] }) {
  const career = useDojoCareer(), energy = useEnergy();
  const bestBud = useBestBud((s) => s.bestBud);
  const links = useMoodLinks((s) => s.linksByToken);
  const records = team.map((f) => recordFor(career, f.tokenId));
  const history = (career.history ?? []).filter((h) => team.some((f) => h.ids.includes(f.tokenId)));
  const nameOf = (id: number) => { const f = team.find((x) => x.tokenId === id); return f ? displayFiniName(f) : "A friend"; };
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

  return (
    <div className="guys-record">
      <ul className="guys-three">
        {team.map((f, i) => {
          const name = displayFiniName(f), r = records[i], left = energy.energyOf(f.tokenId);
          const link = links[String(f.tokenId)], source = link && moodSourceById(link.sourceId), snack = SNACKS[FAVES[f.family]?.item];
          return (
            <li key={f.tokenId} style={{ "--fb-theirs": clanColor(f.clan) } as CSSProperties}>
              <Link to={`/fini/${f.tokenId}`} className="guys-three__art" aria-label={`Visit ${name}`}>
                <Fini3DPreview tokenId={f.tokenId} clip="fin_neutral_idle2" mood="happy" interactive={false} />
              </Link>
              <h2><Link to={`/fini/${f.tokenId}`}>{name}</Link></h2>
              <p className="guys-quiet">{f.tokenId === bestBud ? "Your favourite. " : ""}{CUTE_FAMILY[f.family].name}, {ROLE_META[f.role].name.toLowerCase()}, level {levelFromXp(career.xpByToken[String(f.tokenId)] ?? 0)}</p>
              <p>{known(r, i)}</p>
              <dl>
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
            </li>
          );
        })}
      </ul>

      <section className="guys-battles">
        <div>
          <h2>{played ? `${career.matchesWon} won, ${career.matchesLost} lost` : "No battles yet"}</h2>
          <p>{career.cupsWon ? `${career.cupsWon} ${career.cupsWon === 1 ? "cup" : "cups"} so far.` : played ? "No cup yet. It'll come." : `Your first cup is ${TOTAL_ROUNDS} battles. The order you stand in matters most.`}</p>
          <Link className="fb-button" to="/run">{played ? "Start a cup" : "Start your first cup"}</Link>
        </div>
        {history.length > 0 && (
          <ol>
            {history.slice(0, 6).map((h) => (
              <li key={h.at}>
                <b>{h.outcome === "you" ? "Won" : h.outcome === "them" ? "Lost" : "Draw"}</b>
                <span>{h.rival}<small>Round {h.round}</small></span>
                <span>{nameOf(h.star)} stood out</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="guys-shelf">
        <h2>Souvenirs</h2>
        <p>{career.souvenirs.length} of {SOUVENIRS.length}, from winning cups.</p>
        <ul>{SOUVENIRS.map((s) => { const got = career.souvenirs.includes(s.id); return <li key={s.id} className={got ? "is-got" : ""}>{s.label}{!got && <span className="sr-only"> (not yet)</span>}</li>; })}</ul>
      </section>
    </div>
  );
}
