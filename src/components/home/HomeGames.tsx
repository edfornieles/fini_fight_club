/** Fight Club and Rally, side by side. */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

const ClubArt = lazy(() => import("./ClubArt"));
const RallyArt = lazy(() => import("../rally/RallyArt"));

export function HomeGames({ driver, team }: { driver: number; /** Who fights: your first three. */ team: number[] }) {
  const stage = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!stage.current) return;
    const seen = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "240px" });
    seen.observe(stage.current);
    return () => seen.disconnect();
  }, []);
  return (
    <section className="home-games">
      <Link to="/run" className="home-game home-game--club">
        <div className="home-game__stage" aria-hidden="true">
          {near && <Suspense fallback={null}><ClubArt team={team} /></Suspense>}
        </div>
        <div>
          <h2>Fight Club</h2>
          <p>Your three against theirs. The order they stand in decides more than you'd think.</p>
          <span className="fb-button fb-button--light">Start a cup</span>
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
    </section>
  );
}
