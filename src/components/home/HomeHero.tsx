/** The top of the home page. With a favourite: they're standing there, ready to talk. Without one: the pack. */
import { lazy, Suspense, useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { roster } from "../../game/run/roster";
import { useLinkedMood } from "../../hooks/useLinkedMood";
import { clanColor } from "../../lib/clanColor";
import { currentPhase } from "../../lib/daylight";
import { displayFiniName, useFiniNames } from "../../state/finiNamesStore";
import { useFriendship } from "../../state/friendshipStore";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import { HomeChat } from "./HomeChat";

const HomeScene = lazy(() => import("./HomeScene"));

function useNarrow() {
  const [narrow, setNarrow] = useState(() => matchMedia("(max-width: 820px)").matches);
  useEffect(() => {
    const q = matchMedia("(max-width: 820px)"), on = () => setNarrow(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return narrow;
}

export function FavouriteHero({ tokenId }: { tokenId: number }) {
  useFiniNames((s) => s); // re-render when a name changes
  const narrow = useNarrow(), phase = currentPhase(), linked = useLinkedMood(tokenId);
  const fini = roster.find((f) => f.tokenId === tokenId);
  const name = fini ? displayFiniName(fini) : "Your favourite";
  useEffect(() => {
    const t = window.setTimeout(() => useFriendship.getState().seen(), 3000);
    return () => window.clearTimeout(t);
  }, [tokenId]);
  return (
    <section className="home-hero" data-phase={phase} style={{ "--fb-theirs": clanColor(fini?.clan), "--letters": name.length } as CSSProperties} aria-label={name}>
      <ArenaErrorBoundary fallback={null} resetKey={tokenId}>
        <Suspense fallback={null}>
          <HomeScene phase={phase} cast={[{ tokenId, x: 0, turn: 0 }]} aim={narrow ? { x: 0.5, y: 0.5, tall: 0.38, across: 2.1 } : { x: 0.5, y: 0.57, tall: 0.5 }} />
        </Suspense>
      </ArenaErrorBoundary>
      <div className="home-hero__who">
        <h1><Link to={`/fini/${tokenId}`}>{name}</Link></h1>
        {linked.linked ? linked.subject && (
          <p>{linked.subject}{linked.tempC != null ? `, ${Math.round(linked.tempC)}°C` : ""}</p>
        ) : <p><Link to={`/meet?link=${tokenId}`}>Link {name} to something you love</Link></p>}
      </div>
      <HomeChat tokenId={tokenId} name={name} />
    </section>
  );
}

const CREW = [
  { tokenId: 1083, x: -2.5, z: -0.7, turn: 0.3, clip: "fin_neutral_idle2" },
  { tokenId: 1095, x: -1.3, z: 0, turn: 0.18, clip: "fin_happy_idle2" },
  { tokenId: 1068, x: 0, z: 0.35, clip: "fin_neutral_wave" },
  { tokenId: 121, x: 1.3, z: 0, turn: -0.18, clip: "fin_happy_idle2" },
  { tokenId: 1207, x: 2.5, z: -0.7, turn: -0.3, clip: "fin_neutral_idle2" },
];

export function PackHero() {
  const narrow = useNarrow(), phase = currentPhase();
  return (
    <section className="home-hero home-hero--pack" data-phase={phase}>
      <ArenaErrorBoundary fallback={null} resetKey="crew">
        <Suspense fallback={null}>
          <HomeScene phase={phase} cast={narrow ? CREW.slice(1, 4) : CREW} aim={narrow ? { x: 0.5, y: 0.66, tall: 0.4, across: 3.9 } : { x: 0.5, y: 0.7, tall: 0.42, across: 7 }} />
        </Suspense>
      </ArenaErrorBoundary>
      <div className="home-hero__pitch">
        <h1>Five in a pack. One of them gets you.</h1>
        <p>Pick a favourite, link it to your team, your weather or your games, and it lives through all of it with you.</p>
        <Link className="fb-button fb-button--light" to="/meet">Open a free pack</Link>
      </div>
    </section>
  );
}
