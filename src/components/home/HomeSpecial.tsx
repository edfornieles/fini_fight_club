/** The banner for this month's special. It changes by itself: state/visitors.ts knows who is here, for this, the packs and the Collection page alike.
 *  Each special brings its own film, wide and tall, .mp4 and a still .webp (scripts/specials). Two who come together share one. */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { newSpecials } from "../../game/run/newSpecials";
import type { Fini } from "../../game/run/roster";
import { countHoney } from "../../lib/honeyCount";
import { HONEY_PATH, PAIR, PAIR_NAMES, pairHere, readyPicture, sendHoney } from "../../lib/honeyTrap";
import { useVisitors, type Visitor } from "../../state/visitors";
import { lastDay, left } from "../../state/visitorWords";
import { wordsAbout } from "../../world/cards";
import { useAccount } from "../../state/accountStore";
import { LoopFilm } from "./LoopFilm";
import "./special.css";

/** Where the film is, and what it shows, for people who can't see it. A special without a line here has no film, and gets no banner. */
type Film = { at: string; shows: string };
const HONEY_FILM: Film = { at: "/specials/honeytrap/", shows: "Jenboo shows off his best chip in front of a big moon. Aliboo slips it behind her back, winks, and gives it back" };
const FILMS: Record<number, Film> = {
  11818: { at: "/specials/11818/", shows: "Marxiboo on a wooden crate, one paw in the air, speaking to a crowd of cheering Finiboos" },
};
export const filmFor = (token: number): Film | undefined => ((PAIR as readonly number[]).includes(token) ? HONEY_FILM : FILMS[token]);

export function HomeSpecial() {
  const out = useVisitors(), pair = pairHere(out);
  const visitor = out.find((v) => v.here && FILMS[v.token]), fini = newSpecials.find((f) => f.tokenId === visitor?.token);
  if (pair) return <PairBanner visitor={pair[0]} />;
  return visitor && fini ? <Banner key={visitor.token} visitor={visitor} fini={fini} /> : null;
}

function Banner({ visitor, fini }: { visitor: Visitor; fini: Fini }) {
  const { token } = visitor;
  const mine = useAccount((s) => [...(s.starters ?? []), ...s.bench].includes(token));
  return (
    <section className="special" aria-labelledby="special">
      <div className="special__film"><LoopFilm at={FILMS[token].at} alt={FILMS[token].shows} /></div>
      <div className="special__words">
        <h2 id="special">{fini.name}</h2>
        <p className="special__line">{wordsAbout(fini)}</p>
        <p>Limited edition. In packs until {lastDay(visitor)}. <span>{left(visitor, Date.now())}.</span></p>
        <Link className="fb-button special__do" to={mine ? `/fini/${token}` : "/collection#next-pack"}>{mine ? `Visit ${fini.name}` : "Open a pack"}</Link>
      </div>
    </section>
  );
}

/** Aliboo and Jenboo, and the game they're in (ed, 29 December 2026). */
function PairBanner({ visitor }: { visitor: Visitor }) {
  const [said, say] = useState("");
  useEffect(() => void readyPicture(), []);
  return (
    <section className="special special--pair" aria-labelledby="special">
      <div className="special__film"><LoopFilm at={HONEY_FILM.at} alt={HONEY_FILM.shows} /></div>
      <div className="special__words">
        <h2 id="special" aria-label={PAIR_NAMES}>Aliboo &amp; Jenboo</h2>
        <p className="special__line">He makes the best chips in the world. She's been sent to get them.</p>
        <p><i>Two limited editions. </i>In packs until {lastDay(visitor)}. <span>Play their game and win Stars.</span></p>
        <div className="special__all">
          <Link className="fb-button special__do" to={HONEY_PATH} onClick={() => countHoney("press")}>Play Honey Trap <small>16+</small></Link>
          <Link className="fb-button special__do" to="/collection#next-pack">Open a pack</Link>
          <button type="button" className="fb-button special__do" onClick={() => void sendHoney().then(say)}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 13v7h14v-7" /></svg>
            Share
          </button>
        </div>
        <p className="special__said" role="status">{said}</p>
      </div>
    </section>
  );
}
