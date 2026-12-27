/** The one currency, shown the same way everywhere: Stars. Tapping it opens
 *  the Pantry, which is where stars get spent. Used in the site nav and in the
 *  game screens that hide the nav (Fight Club cups, Rally). */
import { Link } from "react-router-dom";
import { useAccount } from "../state/accountStore";
import "./starsChip.css";

export function StarsChip({ tone = "light" }: { tone?: "light" | "game" }) {
  const stars = useAccount((s) => s.stars);
  return (
    <Link to="/pantry" className={`stars-chip stars-chip--${tone}`} title="Your Stars. Spend them in the Pantry" aria-label={`${stars} Stars. Open the Pantry`}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#ffd95f" stroke="#ffd95f" strokeWidth="3" strokeLinejoin="round" d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8Z" /></svg>
      <b>{stars.toLocaleString()}</b>
    </Link>
  );
}
