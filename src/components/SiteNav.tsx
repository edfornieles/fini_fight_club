import { Link, NavLink, useLocation } from "react-router-dom";
import { StarsChip } from "./StarsChip";
import { useAccount } from "../state/accountStore";
import "../styles/finiboo.css";
import "./siteNav.css";

const PLACES = [["/start", "My Guys"], ["/play", "Play"], ["/collection", "Collection"], ["/leaderboard", "Leaderboard"]] as const;

/** On the home page and each Finiboo's own page it lies over the picture. On phones the four places sit along the bottom, by your thumb. */
export function SiteNav() {
  const home = /^\/(fini\/[^/]+\/?)?$/.test(useLocation().pathname);
  return (
    <nav className={`site-nav${home ? " site-nav--home" : ""}`} aria-label="Main">
      <Link className="site-nav__logo" to="/" aria-label="Finiboo home"><img src="/finiboo-logo.svg" alt="" width={121} height={30} /></Link>
      <div className="site-nav-links">
        {PLACES.map(([to, label]) => <NavLink key={to} to={to}>{label}</NavLink>)}
      </div>
      <div className="site-nav__you">
        <StarsChip />
        <AccountButton />
      </div>
    </nav>
  );
}

function AccountButton() {
  const { email, logOut } = useAccount();
  return email
    ? <button type="button" className="site-nav__account" onClick={() => void logOut()} title={email}>Log out</button>
    : <Link className="site-nav__account" to="/start?login=1">Log in</Link>;
}
