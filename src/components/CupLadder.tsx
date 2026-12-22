import { cups, unlocked, type Tier } from "../game/dojo/ladder";
import { useEnergy } from "../state/energyStore";
const finiByToken = (id: number) => roster.find((f) => f.tokenId === id);
import { MAX_ENERGY, formatWait, msToNext } from "../game/energy";
import { displayFiniName } from "../state/finiNamesStore";
import { roster } from "../game/run/roster";
import { useState } from "react";
import { useDojoCareer } from "../state/dojoStore";
import { useAccount } from "../state/accountStore";
import { Link } from "react-router-dom";
import { lazy, Suspense, type CSSProperties } from "react";
import "./cupLadder.css";

const CupIsland = lazy(() => import("./three/CupIsland").then((m) => ({ default: m.CupIsland })));

export function CupLadder({ enter }: { enter: (tier: Tier) => void }) {
  const wins = useDojoCareer((s) => s.tierWins);
  const starters = useAccount((s) => s.starters);
  const energy = useEnergy();
  const [tiredNote, setTiredNote] = useState<string | null>(null);
  const team = starters ?? [];
  const go = (tier: Tier) => {
    const tired = energy.enterCup(team);
    if (tired.length) {
      const names = tired.map((id) => { const f = finiByToken(id); return f ? displayFiniName(f) : `#${id}`; });
      setTiredNote(`${names.join(" and ")} ${tired.length > 1 ? "are" : "is"} too sleepy for a cup. Feed them a snack, let them nap, or swap in someone from your binder.`);
      return;
    }
    enter(tier);
  };
  const teamXp = useDojoCareer((s) => (starters ?? []).reduce((n, id) => n + (s.xpByToken[id] ?? 0), 0));
  return (
    <main className="cup-world">
      <div className="cup-world__clouds" aria-hidden="true">
        <span /><span /><span /><span />
      </div>
      <header className="cup-world__head">
        <Link to="/start">← My Guys</Link>
        <small>Dojo Tournament</small>
        <h1>Choose your Cup</h1>
        <p>Win five battles to lift the trophy. Each loss costs a heart.</p>
        <p className="cup-world__xp">
          ✨ Your team has <b>{teamXp} XP</b>. New islands rise as your three grow.
        </p>
        <div className="cup-energy">
          {team.map((id) => {
            const f = finiByToken(id), e = energy.energyOf(id), wait = msToNext(energy.energy[id], Date.now());
            return (
              <a key={id} href={`/fini/${id}`} className={`cup-energy__fini${e === 0 ? " is-tired" : ""}`}>
                <b>{f ? displayFiniName(f) : `#${id}`}</b>
                <span>{"⚡".repeat(e)}<i>{"⚡".repeat(MAX_ENERGY - e)}</i></span>
                {e === 0 ? <small>💤 napping · {formatWait(wait)}</small> : e < MAX_ENERGY ? <small>+1 in {formatWait(wait)}</small> : <small>full of beans</small>}
              </a>
            );
          })}
        </div>
        <p className="cup-energy__rule">Each cup costs every Fini 1 ⚡. Losing a cup costs 1 more. ⚡ comes back by itself, or faster with a snack.</p>
        {tiredNote && <p className="cup-energy__note" role="alert">{tiredNote} <a href="/collection">Swap in a rested Fini →</a></p>}
      </header>

      <div className="cup-isles">
        {cups.map((cup, i) => {
          const open = unlocked(teamXp, i);
          const won = wins[cup.id] ?? 0;
          const pct = Math.min(100, (teamXp / Math.max(1, cup.needXp)) * 100);
          return (
            <article
              key={cup.id}
              className={`cup-isle${open ? "" : " is-locked"}`}
              style={{ "--sky1": cup.sky[0], "--sky2": cup.sky[1], "--i": i, "--glow": cup.theme.glow } as CSSProperties}
            >
              <div className="cup-isle__scene">
                <Suspense fallback={<span className="cup-isle__fallback">{cup.icon}</span>}>
                  <CupIsland theme={cup.theme} locked={!open} />
                </Suspense>
              </div>
              <div className="cup-isle__plate">
                <span className="cup-isle__place">{cup.place}</span>
                <h2>
                  {cup.icon} {cup.name} Cup{!open && " 🔒"}
                </h2>
                <p className="cup-isle__hearts">{"♥".repeat(cup.hearts)}<i>{"♥".repeat(3 - cup.hearts)}</i></p>
                <p className="cup-isle__prize">
                  Win: <b>{cup.prize}</b>
                  {won > 0 && <span> · 🏆 ×{won}</span>}
                </p>
                {open ? (
                  <button onClick={() => go(cup.id)}>{won ? "Play again →" : "Set sail →"}</button>
                ) : (
                  <div className="cup-isle__progress">
                    <div><span style={{ width: `${pct}%` }} /></div>
                    <small>{teamXp} / {cup.needXp} XP to unlock</small>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
      <p className="cup-world__foot">Play saved player teams or practice rivals when no match is available.</p>
    </main>
  );
}
