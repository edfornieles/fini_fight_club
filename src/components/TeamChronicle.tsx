/**
 * Warm washi-paper Team Chronicle sitting right beneath the 3D Japanese Dojo
 * room on `/start`. Displays real battle history, souvenirs, XP ranks, MVP
 * stars, and favourite dojo snacks — all pulled live from `useDojoCareer`.
 */
import { Link } from "react-router-dom";
import { useBestBud } from "../state/bestBud";
import { useEnergy } from "../state/energyStore";
import { MAX_ENERGY, formatWait, msToNext } from "../game/energy";
import type { CSSProperties } from "react";
import type { Fini } from "../game/run/roster";
import { ROLE_META } from "../game/familyRoles";
import { FAVES, SNACKS, SOUVENIRS } from "../game/dojo";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { displayFiniName } from "../state/finiNamesStore";
import { bondTitle, recordFor, useDojoCareer, type FiniRecord } from "../state/dojoStore";
import { moodSourceById } from "../lib/moodSources";
import type { MoodLink } from "../state/moodLinkStore";

const ZABUTON_COLORS = ["#f0b0be", "#b5d1b4", "#c5bce8"];

function dojoRank(xp: number): { label: string; next: number; pct: number } {
  if (xp >= 300) return { label: "Dojo Sensei", next: xp, pct: 100 };
  if (xp >= 150) return { label: "Rising Star", next: 300, pct: Math.round(((xp - 150) / 150) * 100) };
  if (xp >= 60) return { label: "Trainee", next: 150, pct: Math.round(((xp - 60) / 90) * 100) };
  return { label: "Rookie", next: 60, pct: Math.round((xp / 60) * 100) };
}

function linkBadge(link?: MoodLink): string {
  if (!link) return "💤 Unlinked";
  const src = moodSourceById(link.sourceId);
  if (!src) return "💤 Unlinked";
  const val = Object.values(link.config)[0]?.trim();
  return `${src.emoji} ${val || src.label}`;
}

export function TeamChronicle({
  teamName,
  team,
  linksByToken,
  onEditLinks,
}: {
  teamName: string;
  team: Fini[];
  linksByToken: Record<string, MoodLink>;
  onEditLinks: () => void;
}) {
  const bestBud = useBestBud((s) => s.bestBud);
  const energy = useEnergy();
  const career = useDojoCareer();
  const totalMatches = career.matchesWon + career.matchesLost;
  const winRate = totalMatches > 0 ? `${Math.round((career.matchesWon / totalMatches) * 100)}%` : "—";
  const totalStars = team.reduce((sum, f) => sum + (career.starsByToken[String(f.tokenId)] ?? 0), 0);
  const recs = team.map((f) => recordFor(career, f.tokenId));
  const teamKos = recs.reduce((n, r) => n + r.knockouts, 0);
  const teamBest = Math.max(0, ...recs.map((r) => r.best));
  const history = (career.history ?? []).filter((h) => team.some((f) => h.ids.includes(f.tokenId)));
  const nameOf = (id: number) => { const f = team.find((x) => x.tokenId === id); return f ? displayFiniName(f) : "A friend"; };
  /** The one thing each Fini is known for in this team. */
  const known = (r: FiniRecord, i: number) => {
    if (!r.fought) return history.length ? "Hasn’t stepped in yet. Try putting them first!" : totalMatches ? "Their battle record starts from the next battle" : "Waiting for their first battle";
    const top = (k: keyof FiniRecord) => r[k] > 0 && recs.every((o, j) => j === i || o[k] < r[k]);
    if (top("knockouts")) return "🥋 The team’s top knocker-outer";
    if (top("best")) return `💥 Hits the hardest: ${r.best} in one go`;
    if (top("megas")) return "🌟 Mega machine";
    if (!r.fainted) return "🛡️ Never been knocked out";
    if (top("fought")) return "💪 Always in the thick of it";
    return r.won ? `Has won ${r.won} of ${r.fought} battles` : "Training hard for a first win";
  };

  return (
    <section className="chronicle" aria-label={`${teamName} dojo chronicle`}>
      <div className="chronicle__trim" aria-hidden="true" />
      <div className="chronicle__inner">
        <header className="chronicle__head">
          <div>
            <span className="chronicle__eyebrow">Dojo Chronicle</span>
            <h2>{teamName}’s journey</h2>
          </div>
          <div className="chronicle__actions">
            <Link to="/trade" className="chronicle__btn">
              Tea Loft & Trade
            </Link>
            <button type="button" className="chronicle__btn" onClick={onEditLinks}>
              Edit links
            </button>
            <Link to="/run" className="chronicle__btn is-vermilion">
              Do battle →
            </Link>
          </div>
        </header>

        {/* ── Team Scroll Record ── */}
        <div className="chronicle__stats">
          <div className="chronicle__stat">
            <span>Record</span>
            <strong>
              {career.matchesWon}W – {career.matchesLost}L
            </strong>
          </div>
          <div className="chronicle__stat">
            <span>Win Rate</span>
            <strong>{winRate}</strong>
          </div>
          <div className="chronicle__stat">
            <span>Cups Won</span>
            <strong>🏆 {career.cupsWon}</strong>
          </div>
          <div className="chronicle__stat">
            <span>Knockouts</span>
            <strong>🥋 {teamKos}</strong>
          </div>
          <div className="chronicle__stat">
            <span>Biggest hit</span>
            <strong>💥 {teamBest || "—"}</strong>
          </div>
          <div className="chronicle__stat">
            <span>MVP awards</span>
            <strong>🏅 {totalStars}</strong>
          </div>
        </div>

        {/* ── Friendly prompt when no battles yet ── */}
        {totalMatches === 0 && (
          <div className="chronicle__empty">
            <span aria-hidden="true">📜</span>
            <div>
              <strong>Your dojo scroll is brand new</strong>
              <p>
                Head out to the sunlit meadow to battle rival trios, earn XP, win MVP awards, and collect cozy
                souvenirs for your room.
              </p>
            </div>
            <Link to="/run" className="chronicle__btn is-vermilion">
              Start first run →
            </Link>
          </div>
        )}

        {/* ── Individual Battle Dossiers ── */}
        <div className="chronicle__subheading">
          <h3>Your three</h3>
          <span>How each of them has done in battle</span>
        </div>

        <div className="chronicle__roster">
          {team.map((f, i) => {
            const isBud = bestBud === f.tokenId;
            const name = displayFiniName(f);
            const xp = career.xpByToken[String(f.tokenId)] ?? 0;
            const stars = career.starsByToken[String(f.tokenId)] ?? 0;
            const rank = dojoRank(xp);
            const bond = career.bonds[f.tokenId] ?? 0;
            const fam = CUTE_FAMILY[f.family];
            const role = ROLE_META[f.role];
            const fave = FAVES[f.family];
            const snack = fave ? SNACKS[fave.item] : null;
            const pad = ZABUTON_COLORS[i % ZABUTON_COLORS.length];

            return (
              <article key={f.tokenId} className={`dossier${isBud ? " is-bud" : ""}`} style={{ "--pad": pad } as CSSProperties}>
                <div className="dossier__top">
                  <span className="dossier__seat" aria-hidden="true">
                    {isBud ? "💛" : i + 1}
                  </span>
                  <div className="dossier__title">
                    <h4>{name}</h4>
                    <small>
                      {fam.name} · {role.icon} {role.name}
                    </small>
                  </div>
                  {isBud ? (
                    <span className="dossier__bud" title="Your true Fini. Can't be lost, traded or put up in a duel.">
                      💛 Best bud
                    </span>
                  ) : (
                    <span className="dossier__rank">{rank.label}</span>
                  )}
                </div>

                <Link to={`/fini/${f.tokenId}`} className={`dossier__energy${energy.energyOf(f.tokenId) === 0 ? " is-tired" : ""}`} title="Energy: each cup costs 1 ⚡. Feed a snack to refill.">
                  {"⚡".repeat(energy.energyOf(f.tokenId))}<i>{"⚡".repeat(MAX_ENERGY - energy.energyOf(f.tokenId))}</i>
                  <small>{energy.energyOf(f.tokenId) === 0 ? `💤 napping · ${formatWait(msToNext(energy.energy[f.tokenId], Date.now()))}` : energy.energyOf(f.tokenId) < MAX_ENERGY ? "Feed a snack →" : "Full of beans"}</small>
                </Link>
                <p className="dossier__known">{known(recs[i], i)}</p>
                <dl className="dossier__grid">
                  <div><dt>Battles</dt><dd>{recs[i].won}<small> won of {recs[i].fought}</small></dd></div>
                  <div><dt>Knockouts</dt><dd>{recs[i].knockouts}</dd></div>
                  <div><dt>Best hit</dt><dd>{recs[i].best || "—"}</dd></div>
                  <div><dt>Megas</dt><dd>{recs[i].megas}</dd></div>
                  <div><dt>Star player</dt><dd>🏅 {stars}</dd></div>
                  <div><dt>Damage</dt><dd>{recs[i].damage}</dd></div>
                </dl>
                <div className="dossier__xp">
                  <div>
                    <span>✨ {xp} XP</span>
                    <span>♥ {bondTitle(bond)}</span>
                    {snack && <span title={fave.why}>Loves {snack.icon}</span>}
                    <span>{linkBadge(linksByToken[String(f.tokenId)])}</span>
                  </div>
                  <div className="dossier__bar" role="progressbar" aria-label={`${rank.label}, ${rank.pct}% to next rank`} aria-valuenow={rank.pct} aria-valuemin={0} aria-valuemax={100}>
                    <i style={{ width: `${Math.max(4, rank.pct)}%` }} />
                  </div>
                </div>
                <div className="dossier__links">
                  <Link to={`/fini/${f.tokenId}`} className="dossier__btn is-accent">
                    Visit {name} →
                  </Link>
                </div>
              </article>
            );
          })}
        </div>

        <div className="chronicle__subheading">
          <h3>Recent battles</h3>
          <span>{history.length ? "Newest first" : "Your next battles will show up here"}</span>
        </div>
        {history.length > 0 && (
          <ol className="battle-log">
            {history.slice(0, 6).map((h) => (
              <li key={h.at} className={`is-${h.outcome}`}>
                <b>{h.outcome === "you" ? "Won" : h.outcome === "them" ? "Lost" : "Draw"}</b>
                <span>vs {h.rival} <small>Round {h.round}</small></span>
                <span>🏅 {nameOf(h.star)}</span>
                <span className="battle-log__ko">
                  {Object.entries(h.ko).filter(([, n]) => n > 0).map(([id, n]) => `${nameOf(+id)} 🥋${n > 1 ? `×${n}` : ""}`).join("  ") || "No knockouts"}
                </span>
              </li>
            ))}
          </ol>
        )}

        {/* ── Wooden Souvenir Shelf ── */}
        <div className="chronicle__shelf-wrap">
          <div className="chronicle__subheading">
            <h3>Souvenir shelf</h3>
            <span>
              {career.souvenirs.length} of {SOUVENIRS.length} collected from cup wins
            </span>
          </div>
          <div className="chronicle__shelf">
            {SOUVENIRS.map((s) => {
              const earned = career.souvenirs.includes(s.id);
              return (
                <div key={s.id} className={`souvenir${earned ? " is-earned" : ""}`}>
                  <span aria-hidden="true">{s.emoji}</span>
                  <small>{s.label}</small>
                </div>
              );
            })}
          </div>
          <div className="chronicle__plank" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
