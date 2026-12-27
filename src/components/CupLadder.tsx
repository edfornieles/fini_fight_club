import { cups, unlocked, type Tier } from "../game/dojo/ladder";
import { StarsChip } from "./StarsChip";
import { useEnergy } from "../state/energyStore";
const finiByToken = (id: number) => roster.find((f) => f.tokenId === id);
import { displayFiniName } from "../state/finiNamesStore";
import { roster } from "../game/run/roster";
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
  const team = starters ?? [];
  const nameOf = (id: number) => { const f = finiByToken(id); return f ? displayFiniName(f) : `#${id}`; };
  // Everyone going needs some energy. They rest and eat in My Guys.
  const tired = team.filter((id) => !energy.energyOf(id));
  const go = (tier: Tier) => { if (!energy.enterCup(team).length) enter(tier); };
  const teamXp = useDojoCareer((s) => (starters ?? []).reduce((n, id) => n + (s.xpByToken[id] ?? 0), 0));
  return (
    <main className="cup-world">
      <div className="cup-world__clouds" aria-hidden="true">
        <span /><span /><span /><span />
      </div>
      <header className="cup-world__head">
        <div className="cup-world__toprow"><Link to="/start">← My Guys</Link><StarsChip tone="game" /></div>
        <small>Tournament</small>
        <h1>Choose your Cup</h1>
        <p>Three battles. Get through two teams, then beat the boss to lift the trophy.</p>
        <p className="cup-world__xp">
          ✨ Your team has <b>{teamXp} XP</b>. New islands rise as your three grow.
        </p>
        {tired.length > 0 && (
          <p className="cup-energy__note" role="alert">
            {tired.map(nameOf).join(" and ")} {tired.length > 1 ? "are" : "is"} too tired to play. A treat or a rest will help.{" "}
            <Link to="/start">Back to My Guys →</Link>
          </p>
        )}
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
                  <button disabled={tired.length > 0} onClick={() => go(cup.id)}>{won ? "Play again →" : "Set sail →"}</button>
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
