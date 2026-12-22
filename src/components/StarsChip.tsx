/** The one currency, shown the same way everywhere: ⭐ Stars. Tapping it opens
 *  the Pantry, which is where stars get spent. Used in the site nav and in the
 *  game screens that hide the nav (Fight Club cups, Rally). */
import { Link } from "react-router-dom";
import { useAccount } from "../state/accountStore";
import "./starsChip.css";

export function StarsChip({ tone = "light" }: { tone?: "light" | "game" }) {
  const stars = useAccount((s) => s.stars);
  return (
    <Link to="/pantry" className={`stars-chip stars-chip--${tone}`} title="Your Stars. Spend them in the Pantry" aria-label={`${stars} Stars. Open the Pantry`}>
      <span aria-hidden>⭐</span>
      <b>{stars.toLocaleString()}</b>
    </Link>
  );
}
