/** After battles one and two: three things drift down in bubbles, and you take one of them. */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { needsOne, PICNIC_HP, SNACKS, STAR_ATK, type DojoRun, type Surprise } from "../../game/dojo";
import { cupFor } from "../../game/dojo/ladder";
import { useNarrow } from "../../hooks/useNarrow";
import { burstSound, chargeSound } from "../../lib/packSound";
import { DETERMINED } from "../../lib/sulks";
import { useDojoCareer } from "../../state/dojoStore";
import { Growth } from "../three/Growing";
import { inARow, roundLight, underSky } from "./stage";
import "./surprises.css";

const HomeScene = lazy(() => import("../home/HomeScene"));
const Podium = lazy(() => import("./Podium"));
const Bubbles = lazy(() => import("./Bubbles"));

const LOOK = [["fin_happy_idle2", "fin_happy_jumpwave"], ["fin_happy_jumpwave", "fin_happy_idle2"], ["fin_happy_idle2", "fin_neutral_wave"]];
/** Long enough to see it land and pop. */
const TAKE_MS = 1350;

const words = (s: Surprise): [name: string, does: string] => {
  if (s.kind === "snack") return [SNACKS[s.snack].name, SNACKS[s.snack].summary];
  if (s.kind === "mega") return ["Full Mega", "One starts with a full Mega bar"];
  if (s.kind === "star") return ["Fallen star", `One gets +${STAR_ATK} ⚔`];
  if (s.kind === "picnic") return ["Picnic", `All three get +${PICNIC_HP} ♥`];
  return [s.unit.name, `⚔ ${s.unit.atk} ♥ ${s.unit.hp}. Joins for this cup`];
};

export function Surprises({ run, take }: { run: DojoRun; take: (index: number, target?: number) => void }) {
  const narrow = useNarrow();
  const offer = run.offer!;
  const [growth] = useState(() => new Growth());
  const [chosen, choose] = useState<number | null>(null);
  const [taken, setTaken] = useState<{ index: number; target?: number } | null>(null);
  // After a lost battle they look set on the next one, until something nice lands.
  const [lost] = useState(() => useDojoCareer.getState().history[0]?.outcome === "them");
  const s = chosen === null ? null : offer[chosen];
  const asking = !!s && needsOne(s) && !taken;
  const light = roundLight(run.tier, run.round - 1);
  const tier = cupFor(run.tier).id;

  const latest = useRef(take);
  latest.current = take;
  useEffect(() => {
    if (!taken) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return latest.current(taken.index, taken.target);
    chargeSound();
    const pop = setTimeout(burstSound, 750);
    const done = setTimeout(() => latest.current(taken.index, taken.target), TAKE_MS);
    return () => { clearTimeout(pop); clearTimeout(done); };
  }, [taken]);

  const pick = (index: number) => {
    if (taken) return;
    choose(index);
    if (!needsOne(offer[index])) setTaken({ index });
  };
  const give = (target: number) => { if (asking) setTaken({ index: chosen!, target }); };

  const low = lost && !taken;
  const row = inARow(run.team.map((u) => u.tokenId), low ? LOOK.map(() => ["fin_neutral_idle"]) : LOOK, growth).map((c) => ({ ...c, face: low ? DETERMINED : undefined }));
  const spot = taken && row[taken.target ?? 1];
  const over: [number, number, number][] = narrow ? [[-1.36, 3.85, 0], [0, 4.2, 0], [1.36, 3.85, 0]] : [[-2.5, 3.2, 0], [0, 3.6, 0], [2.5, 3.2, 0]];
  return (
    <main className="fight surprises" data-phase={light}>
      <Suspense fallback={null}>
        <HomeScene phase={light} world={tier} aim={narrow ? underSky(true) : { x: 0.5, y: 0.65, tall: 0.23, across: 8 }} cast={row.map((c, i) => ({ ...c, onPress: asking ? () => give(i) : undefined }))}>
          <Suspense fallback={null}>
            <Podium tier={tier} phase={light} growth={growth} />
            <Bubbles offer={offer} at={over} size={narrow ? 0.62 : 0.72} chosen={chosen} landing={spot && [spot.x, taken!.target === undefined ? 2.2 : 1.6, 0.7]} onPress={pick} />
          </Suspense>
        </HomeScene>
      </Suspense>
      <div className="fight-title" key={taken ? "taken" : asking ? "who" : "which"} role="status">
        <h1>{taken ? words(s!)[0] : !asking ? "Take one" : s.kind === "friend" ? "Who rests?" : "Who gets it?"}</h1>
        <p>{taken ? (taken.target === undefined ? "" : s!.kind === "friend" ? `Come on, ${s!.unit.name}!` : `For ${run.team[taken.target].name}.`) : !asking ? "The other two float away." : s.kind === "friend" ? `${s.unit.name} takes their place. They still earn XP.` : `${words(s)[1]}.`}</p>
      </div>
      <div className="fight-foot">
        {asking ? (
          <>
            <div className="coach-row">
              {run.team.map((u, i) => (
                <button key={u.tokenId} type="button" className="coach is-asked" aria-label={`${u.name}, ${u.atk} attack, ${u.hp} health`} onClick={() => give(i)}>
                  <strong>{u.name}</strong>
                  <span>⚔ {u.atk} ♥ {u.hp}</span>
                </button>
              ))}
            </div>
            <button type="button" className="fight-link" onClick={() => choose(null)}>Take something else</button>
          </>
        ) : (
          <div className="coach-row surprises__three">
            {offer.map((x, i) => (
              <button key={i} type="button" className={`coach${chosen === i ? " is-selected" : ""}`} disabled={!!taken && chosen !== i} onClick={() => pick(i)}>
                <strong>{words(x)[0]}</strong>
                <span>{words(x)[1]}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
