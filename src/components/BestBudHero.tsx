/** Home-page hero for returning players: a simple window into your best bud's own habitat
 *  (the same sky, time of day and 3D Fini as their personal page), with their spoken hello.
 *  Tapping it goes into the full habitat (/fini/:id), where the gifts, jobs and memories live. */
import { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { roster } from "../game/run/roster";
import { displayFiniName, useFiniNames } from "../state/finiNamesStore";
import { Fini3DPreview } from "./Fini3DPreview";
import { TalkToBud } from "./TalkToBud";
import { greetingMoment, line } from "../game/budTalk";
import { useFriendship } from "../state/friendshipStore";
import "../pages/finiProfile.css";
import "./bestBudHero.css";

function timeOfDay(h = new Date().getHours()) {
  return h >= 6 && h < 10 ? "morning" : h >= 10 && h < 17 ? "day" : h >= 17 && h < 20 ? "dusk" : "night";
}

export function BestBudHero({ tokenId }: { tokenId: number }) {
  useFiniNames((s) => s); // re-render when a name changes
  const fini = roster.find((f) => f.tokenId === tokenId);
  const name = fini ? displayFiniName(fini) : "Your best bud";
  const nickname = useFriendship((s) => s.nickname);
  const hello = useMemo(() => {
    const l = line(greetingMoment(useFriendship.getState().lastSeen));
    return nickname ? l.replace(/!/, `, ${nickname}!`) : l;
  }, [nickname]);
  useEffect(() => {
    const t = window.setTimeout(() => useFriendship.getState().seen(), 3000);
    return () => window.clearTimeout(t);
  }, [tokenId]);

  return (
    <section className="fini-habitat bud-home" data-mood="happy" data-time={timeOfDay()} aria-label={`${name}'s habitat`}>
      <div className="hab-stars" aria-hidden="true" />
      <div className="hab-celestial" aria-hidden="true" />
      <div className="hab-clouds" aria-hidden="true" />
      <div className="hab-horizon" aria-hidden="true" />
      <div className="bud-home__link">
        <Link to={`/fini/${tokenId}`} className="bud-home__fini" aria-label={`Go into ${name}'s habitat`}>
          <Fini3DPreview tokenId={tokenId} interactive={false} />
        </Link>
        <div className="bud-home__text">
          <TalkToBud tokenId={tokenId} name={name} greeting={hello} stage=".bud-home__fini" env={{ place: "in your little habitat on the home page, peeking out to say hi" }} />
        </div>
      </div>
    </section>
  );
}
