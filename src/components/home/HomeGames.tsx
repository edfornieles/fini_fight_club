/** Fight Club and Rally, side by side. */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import FightClubArt from "../fight-club/FightClubArt";
import { useAccount } from "../../state/accountStore";
import { GAMES_PAGE, INVITE } from "../versus/PlayMore";

const RallyArt = lazy(() => import("../rally/RallyArt"));

export function HomeGames({ driver }: { driver: number }) {
  const stage = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  // A fight starts from the team's own room.
  const starters = useAccount((s) => s.starters);
  useEffect(() => {
    if (!stage.current) return;
    const seen = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "240px" });
    seen.observe(stage.current);
    return () => seen.disconnect();
  }, []);
  return (
    <section className="home-games">
      <Link to={starters ? "/start" : "/run"} className="home-game home-game--club">
        <div className="home-game__stage">
          <FightClubArt alt="Finiboos in the middle of a fight" />
        </div>
        <div>
          <h2>Fight Club</h2>
          <p>Your three against theirs. The order they stand in decides more than you'd think.</p>
          <span className="fb-button">Battle</span>
        </div>
      </Link>
      <Link to="/race" id="rally" className="home-game home-game--rally">
        <div ref={stage} className="home-game__stage" aria-hidden="true">
          {near && <Suspense fallback={null}><RallyArt driver={driver} /></Suspense>}
        </div>
        <div>
          <h2>Rally</h2>
          <p>Pick a driver and take Acornwood mostly sideways.</p>
          <span className="fb-button fb-button--light">Race</span>
        </div>
      </Link>
      <div className="home-game home-friend">
        <div>
          <h2>Play a friend</h2>
          <p>Send one link. They pick a battle or a race, and you both play now.</p>
          <Link className="fb-button" to={INVITE}>Invite a friend</Link>
          <Link className="fb-button fb-button--light" to={GAMES_PAGE}>All games</Link>
        </div>
      </div>
    </section>
  );
}
