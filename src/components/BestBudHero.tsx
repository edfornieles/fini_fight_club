/** Home-page hero for returning players: your best bud waiting in their room.
 *  The whole room is a door into their full habitat (/fini/:id). */
import { Link } from "react-router-dom";
import { roster } from "../game/run/roster";
import { displayFiniName, useFiniNames } from "../state/finiNamesStore";
import { Fini3DPreview } from "./Fini3DPreview";
import "./bestBudHero.css";

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "is up late with you";
  if (h < 12) return "says good morning";
  if (h < 18) return "is waiting for you";
  return "is winding down for the evening";
}

export function BestBudHero({ tokenId }: { tokenId: number }) {
  useFiniNames((s) => s); // re-render when a name changes
  const fini = roster.find((f) => f.tokenId === tokenId);
  const name = fini ? displayFiniName(fini) : "Your best bud";

  return (
    <section className="bud-hero" aria-label={`${name}'s room`}>
      <Link to={`/fini/${tokenId}`} className="bud-hero__room" aria-label={`Go into ${name}'s room`}>
        <div className="bud-hero__wall" aria-hidden="true" />
        <div className="bud-hero__floor" aria-hidden="true" />
        <div className="bud-hero__fini">
          <Fini3DPreview tokenId={tokenId} interactive={false} />
        </div>
        <div className="bud-hero__text">
          <span className="bud-hero__tag">💛 Your best bud</span>
          <h1>
            {name} {greeting()}
          </h1>
          <span className="bud-hero__cta">Go in and play →</span>
        </div>
      </Link>
    </section>
  );
}
