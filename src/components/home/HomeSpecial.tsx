/** The banner for this month's special. It changes by itself: state/visitors.ts knows who is here, for this, the packs and the Collection page alike.
 *  Each special brings its own film, in public/specials/<number>: wide and tall, .mp4 and a still .webp (scripts/specials). */
import { Link } from "react-router-dom";
import { newSpecials } from "../../game/run/newSpecials";
import type { Fini } from "../../game/run/roster";
import { useVisitors, type Visitor } from "../../state/visitors";
import { lastDay, left } from "../../state/visitorWords";
import { wordsAbout } from "../../world/cards";
import { useAccount } from "../../state/accountStore";
import { LoopFilm } from "./LoopFilm";
import "./special.css";

/** What the film shows, for people who can't see it. A special without a line here has no film, and gets no banner. */
export const FILMS: Record<number, string> = {
  11818: "Marxiboo on a wooden crate, one paw in the air, speaking to a crowd of cheering Finiboos",
};

export function HomeSpecial() {
  const visitor = useVisitors().find((v) => v.here && FILMS[v.token]), fini = newSpecials.find((f) => f.tokenId === visitor?.token);
  return visitor && fini ? <Banner key={visitor.token} visitor={visitor} fini={fini} /> : null;
}

function Banner({ visitor, fini }: { visitor: Visitor; fini: Fini }) {
  const { token } = visitor;
  const mine = useAccount((s) => [...(s.starters ?? []), ...s.bench].includes(token));
  return (
    <section className="special" aria-labelledby="special">
      <div className="special__film"><LoopFilm at={`/specials/${token}/`} alt={FILMS[token]} /></div>
      <div className="special__words">
        <h2 id="special">{fini.name}</h2>
        <p className="special__line">{wordsAbout(fini)}</p>
        <p>Limited edition. In packs until {lastDay(visitor)}. <span>{left(visitor, Date.now())}.</span></p>
        <Link className="fb-button special__do" to={mine ? `/fini/${token}` : "/collection#next-pack"}>{mine ? `Visit ${fini.name}` : "Open a pack"}</Link>
      </div>
    </section>
  );
}
