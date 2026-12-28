/** The first thing you see in a cup: who waits at the end of it, and the one rule they fight by. Then you pack. */
import { lazy, Suspense } from "react";
import { bossFor } from "../../game/dojo/bosses";
import { cupFor, type Tier } from "../../game/dojo/ladder";
import { useNarrow } from "../../hooks/useNarrow";
import { roundLight } from "./stage";
import "./surprises.css";

const HomeScene = lazy(() => import("../home/HomeScene"));
const Rays = lazy(() => import("../three/Magic").then((m) => ({ default: m.Rays })));
const PROUD = ["fin_neutral_wave", "fin_happy_idle2", "fin_superhappy_jumpwave", "fin_neutral_idle2"];

export function MeetBoss({ tier, go, say = "Pack your snacks" }: { tier: Tier | undefined; go: () => void; say?: string }) {
  const narrow = useNarrow();
  const cup = cupFor(tier), boss = bossFor(tier), light = roundLight(cup.id, 3);
  return (
    <main className="fight meet-boss" data-phase={light}>
      <Suspense fallback={null}>
        <HomeScene phase={light} world={cup.id} cast={[{ tokenId: boss.unit.tokenId, x: 0, clips: PROUD }]} aim={{ x: 0.5, y: narrow ? 0.6 : 0.58, tall: narrow ? 0.42 : 0.5, across: 2.6 }}>
          <Suspense fallback={null}><Rays at={[0, 1.2, -1.4]} size={6} colour={cup.theme.glow} /></Suspense>
        </HomeScene>
      </Suspense>
      <div className="fight-title is-big">
        <h1>{boss.unit.name}</h1>
        <p>{boss.intro}</p>
      </div>
      <div className="fight-foot">
        <button type="button" className="fb-button fb-button--light" onClick={go}>{say}</button>
      </div>
    </main>
  );
}
