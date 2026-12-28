/** The banner for this month's special. It changes by itself: state/visitors.ts knows who is here, for this, the packs and the Collection page alike.
 *  Each special brings its own film, in public/specials/<number>: wide and tall, .mp4 and a still .webp (scripts/specials). */
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { newSpecials } from "../../game/run/newSpecials";
import type { Fini } from "../../game/run/roster";
import { useVisitors, type Visitor } from "../../state/visitors";
import { lastDay, left } from "../../state/visitorWords";
import { wordsAbout } from "../../world/cards";
import { useAccount } from "../../state/accountStore";
import "./special.css";

/** What the film shows, for people who can't see it. A special without a line here has no film, and gets no banner. */
export const FILMS: Record<number, string> = {
  11818: "Marxboo on a wooden crate, one paw in the air, speaking to a crowd of cheering Finiboos",
};

export function HomeSpecial() {
  const visitor = useVisitors().find((v) => v.here && FILMS[v.token]), fini = newSpecials.find((f) => f.tokenId === visitor?.token);
  return visitor && fini ? <Banner key={visitor.token} visitor={visitor} fini={fini} /> : null;
}

function Banner({ visitor, fini }: { visitor: Visitor; fini: Fini }) {
  const { token } = visitor;
  const film = useRef<HTMLVideoElement>(null), [playing, setPlaying] = useState(false);
  const mine = useAccount((s) => [...(s.starters ?? []), ...s.bench].includes(token));
  // The still stays until the film really runs, so a phone that saves power never shows a play button.
  useEffect(() => {
    const v = film.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    v.muted = true;
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); });
    seen.observe(v);
    return () => seen.disconnect();
  }, []);
  const at = `/specials/${token}`;
  return (
    <section className="special" aria-labelledby="special">
      <picture>
        <source media="(max-width: 820px)" srcSet={`${at}/tall.webp`} width={800} height={1240} />
        <img src={`${at}/wide.webp`} width={1600} height={760} alt={FILMS[token]} />
      </picture>
      <video ref={film} className={playing ? "is-on" : undefined} onPlaying={() => setPlaying(true)} muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1}>
        <source media="(max-width: 820px)" src={`${at}/tall.mp4`} type="video/mp4" />
        <source src={`${at}/wide.mp4`} type="video/mp4" />
      </video>
      <div className="special__words">
        <h2 id="special">{fini.name}</h2>
        <p className="special__line">{wordsAbout(fini)}</p>
        <p>Limited edition. In packs until {lastDay(visitor)}.</p>
        <p className="special__left">{left(visitor, Date.now())}</p>
      </div>
      <Link className="fb-button special__do" to={mine ? `/fini/${token}` : "/collection"}>{mine ? `Visit ${fini.name}` : "Open a pack"}</Link>
    </section>
  );
}
