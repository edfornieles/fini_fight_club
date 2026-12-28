/** Choosing a cup: your three look up at its island, with the trophy on top. One cup at a time. */
import { lazy, Suspense, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { bossFor } from "../game/dojo/bosses";
import { cups, unlocked, type Tier } from "../game/dojo/ladder";
import { fullLeft, payWords } from "../game/fullPay";
import { roster } from "../game/run/roster";
import { useNarrow } from "../hooks/useNarrow";
import { useAccount } from "../state/accountStore";
import { useDojoCareer } from "../state/dojoStore";
import { useEnergy } from "../state/energyStore";
import { displayFiniName } from "../state/finiNamesStore";
import { CUP_LIGHT, inARow, underSky } from "./battle/stage";
import { Growth } from "./three/Growing";
import { StarsChip } from "./StarsChip";

const HomeScene = lazy(() => import("./home/HomeScene"));
const Podium = lazy(() => import("./battle/Podium"));
const CupIsland = lazy(() => import("./three/CupIsland").then((m) => ({ default: m.CupIsland })));
const EXCITED = [["fin_happy_idle2", "fin_neutral_wave"], ["fin_happy_jumpwave", "fin_happy_idle2"], ["fin_happy_idle2", "fin_happy_jump"]];

/** `first` is the cup to open on, such as the one just lost. */
export function CupLadder({ enter, first, children }: { enter: (tier: Tier) => void; first?: Tier; children?: ReactNode }) {
  const won = useDojoCareer((s) => s.tierWins);
  const team = useAccount((s) => s.starters) ?? [];
  const teamXp = useDojoCareer((s) => team.reduce((n, id) => n + (s.xpByToken[id] ?? 0), 0));
  const left = useDojoCareer((s) => fullLeft(s.paid));
  const energy = useEnergy();
  const narrow = useNarrow();
  // Otherwise the easiest one you haven't won yet, or the hardest you can enter.
  const [at, setAt] = useState(() => {
    const can = cups.map((_, i) => i).filter((i) => i === 0 || unlocked(teamXp, i));
    return can.find((i) => cups[i].id === first) ?? can.find((i) => !won[cups[i].id]) ?? can[can.length - 1];
  });
  const cup = cups[at];
  // Each cup grows its own place to stand.
  const growth = useMemo(() => new Growth(), [cup.id]);
  const open = unlocked(teamXp, at);
  const nameOf = (id: number) => {
    const f = roster.find((x) => x.tokenId === id);
    return f ? displayFiniName(f) : `#${id}`;
  };
  // Everyone going needs some energy. They rest and eat in My Guys.
  const tired = team.filter((id) => !energy.energyOf(id));
  const go = () => {
    if (!energy.enterCup(team).length) enter(cup.id);
  };

  return (
    <main className="fight cup-pick" data-phase={CUP_LIGHT[cup.id]}>
      <Suspense fallback={null}>
        <HomeScene phase={CUP_LIGHT[cup.id]} world={cup.id} cast={inARow(team, EXCITED, growth)} aim={underSky(narrow)}>
          <Suspense fallback={null}>
            <Podium tier={cup.id} phase={CUP_LIGHT[cup.id]} growth={growth} />
            <group position={narrow ? [0, 3.95, -0.9] : [-4.4, 2.9, -0.9]} scale={narrow ? 0.95 : 0.8}>
              <CupIsland key={cup.id} theme={cup.theme} />
            </group>
          </Suspense>
        </HomeScene>
      </Suspense>
      <header className="fight-top">
        <Link to="/start" className="fight-chip" aria-label="Back to My Guys">
          <Back />
        </Link>
        <StarsChip tone="game" />
      </header>
      <div className="fight-title" key={cup.id}>
        <h1>{cup.name} Cup</h1>
        <p>{won[cup.id] ? `Won ${won[cup.id] === 1 ? "once" : `${won[cup.id]} times`}. ` : ""}Three battles. The last is {bossFor(cup.id).unit.name}.</p>
      </div>
      <div className="fight-foot">
        <div className="fight-choice" role="group" aria-label="Cups">
          {cups.map((c, i) => (
            <button key={c.id} type="button" aria-pressed={i === at} onClick={() => setAt(i)}>
              {!unlocked(teamXp, i) && <Lock />}
              {c.name}
            </button>
          ))}
        </div>
        {!open ? (
          <div className="fight-locked">
            <i style={{ width: `${(teamXp / cup.needXp) * 100}%` }} />
            <span>Opens at {cup.needXp} XP. You have {teamXp}.</span>
          </div>
        ) : tired.length > 0 ? (
          <Link to="/start" className="fb-button fb-button--light">
            {tired.length === 1 ? `${nameOf(tired[0])} is asleep` : `${tired.length} of them are asleep`}. Wake them with a treat
          </Link>
        ) : (
          <button type="button" className="fb-button fb-button--light cup-pick__go" onClick={go}>
            <span>Enter the {cup.name} Cup</span>
            <small>{payWords(left)}</small>
          </button>
        )}
        {children}
      </div>
    </main>
  );
}

export const Back = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M14.5 5 8 12l6.5 7" />
  </svg>
);
const Lock = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9h-13z" />
  </svg>
);
