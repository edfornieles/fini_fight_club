/** The end of a cup: your three with the trophy under fireworks, or a quiet night and another try. */
import { lazy, Suspense, useEffect, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Link } from "react-router-dom";
import { yours, type DojoRun } from "../../game/dojo";
import { bossFor } from "../../game/dojo/bosses";
import { cupPrize } from "../../game/dojo/cupPrize";
import { cupFor } from "../../game/dojo/ladder";
import { PANTRY_SNACKS, type SnackKind } from "../../game/energy";
import { GEAR } from "../../game/gear";
import { LESS_WORDS, shareOf } from "../../game/fullPay";
import { useNarrow } from "../../hooks/useNarrow";
import { burstSound, chargeSound } from "../../lib/packSound";
import { ItemIcon } from "../ItemIcon";
import { Growth } from "../three/Growing";
import { inARow, roundLight, sulking, underSky } from "./stage";

const HomeScene = lazy(() => import("../home/HomeScene"));
const Podium = lazy(() => import("./Podium"));
const Prize = lazy(async () => {
  const [{ Trophy }, { Rays }, { Fireworks }] = await Promise.all([import("../three/CupIsland"), import("../three/Magic"), import("../three/weather/Seasons")]);
  const time = { value: 0 };
  const Clock = () => {
    useFrame((_, dt) => { time.value += Math.min(dt, 0.05); });
    return null;
  };
  return {
    default: ({ theme, narrow }: { theme: Parameters<typeof Trophy>[0]["theme"]; narrow: boolean }) => (
      <>
        <Clock />
        {!matchMedia("(prefers-reduced-motion: reduce)").matches && <Fireworks time={time} />}
        <Rays at={narrow ? [0, 3.7, -1.2] : [3.7, 1.9, -1.2]} size={7.5} colour={theme.glow} />
        <group position={narrow ? [0, 2.45, -0.3] : [3.7, 0.2, -0.3]} scale={narrow ? 1.55 : 1.9}><Trophy theme={theme} /></group>
      </>
    ),
  };
});

const DANCE = [["fin_superhappy_jumpwave", "fin_happy_jump"], ["fin_dance"], ["fin_happy_jumpwave", "fin_superhappy_jumpwave"]];

export function CupEnd({ run, again }: { run: DojoRun; again: () => void }) {
  const narrow = useNarrow();
  const [growth] = useState(() => new Growth());
  const won = run.phase === "won";
  const cup = cupFor(run.tier), light = roundLight(run.tier, 3);
  const prize = cupPrize(run.tier, run.seed);
  const treats = Object.entries(prize.snacks.reduce<Record<string, number>>((m, k) => ({ ...m, [k]: (m[k] ?? 0) + 1 }), {})) as [SnackKind, number][];
  useEffect(() => {
    if (!won) return;
    chargeSound();
    const t = setTimeout(burstSound, 450);
    return () => clearTimeout(t);
  }, [won]);
  return (
    <main className={`fight cup-end is-${run.phase}`} data-phase={light}>
      <Suspense fallback={null}>
        <HomeScene phase={light} world={cup.id} cast={won ? inARow(yours(run).map((u) => u.tokenId), DANCE, growth) : sulking(inARow(yours(run).map((u) => u.tokenId), undefined, growth))} aim={won ? underSky(narrow) : { ...underSky(narrow), tall: narrow ? 0.3 : 0.4 }}>
          <Suspense fallback={null}><Podium tier={cup.id} phase={light} growth={growth} /></Suspense>
          {won && <Suspense fallback={null}><Prize theme={cup.theme} narrow={narrow} /></Suspense>}
        </HomeScene>
      </Suspense>
      <div className="fight-title is-big">
        <h1>{won ? "Champions!" : run.wins === 2 ? "So close" : "Not this time"}</h1>
        <p>{won ? `The ${cup.name} Cup is yours.` : `The ${cup.name} Cup stays with ${bossFor(run.tier).unit.name}. Your three keep all their XP.`}</p>
      </div>
      <div className="fight-foot">
        {won && (
          <ul className="cup-end__prize" aria-label="What you won">
            <li><Star /><b>{shareOf(prize.stars, run.share)}</b></li>
            {prize.gear.map((g) => <li key={g} title={GEAR[g].name}><ItemIcon id={g} /><b>{GEAR[g].name.split(" ").at(-1)}</b></li>)}
            {treats.map(([k, n]) => <li key={k}><ItemIcon id={k} /><b>{n > 1 ? `${n} ` : ""}{PANTRY_SNACKS[k].name}</b></li>)}
          </ul>
        )}
        {/* A cup saved before Stars were added up has no total to show. */}
        {!won && run.earned !== undefined && <ul className="cup-end__prize" aria-label="What your battles paid"><li><Star /><b>{run.earned}</b>from this cup</li></ul>}
        {run.share !== undefined && run.share < 1 && <p className="cup-end__less">{LESS_WORDS}</p>}
        <Link to="/start" className="fb-button fb-button--light">Back to My Guys</Link>
        <button type="button" className="fight-link" onClick={again}>{won ? "Choose another cup" : "Try again"}</button>
      </div>
    </main>
  );
}

const Star = () => (
  <svg viewBox="0 0 24 24" role="img" aria-label="Stars"><path fill="#ffd95f" stroke="#ffd95f" strokeWidth="3" strokeLinejoin="round" d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8Z" /></svg>
);
