import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { StarsChip } from "./StarsChip";
import { useAccount } from "../state/accountStore";
import { useTeamStore } from "../state/teamStore";
import "../styles/finiboo.css";
import "./siteNav.css";

/** "My Guy" is your favourite, on the front page: it joins the menu once you have Finiboos, and is also where you pick one. The room next to it goes by your team's name.
 *  On the home page, in My Guys and on each Finiboo's own page it lies over the picture, and on the binder it is part of the cover. On phones the places sit along the bottom, by your thumb. */
export function SiteNav() {
  const at = useLocation().pathname, team = useAccount((s) => !!s.starters), name = useTeamStore((s) => s.teamName);
  return (
    <nav className={`site-nav${/^\/(fini\/[^/]+\/?)?$/.test(at) || (at === "/start" && team) || at === "/leaderboard" ? " site-nav--home" : ["/collection", "/pantry"].includes(at) ? " site-nav--cover" : ""}`} aria-label="Main">
      <Link className="site-nav__logo" to="/" aria-label="Finiboo home"><img src="/finiboo-logo.svg" alt="" width={121} height={30} /></Link>
      <div className="site-nav-links">
        {team && <NavLink to="/" end>My Guy</NavLink>}
        <NavLink className="site-nav__team" to="/start" title={name}><span>{name}</span></NavLink>
        <NavLink to="/collection">Collection</NavLink>
        <NavLink to="/leaderboard">Leaderboard</NavLink>
      </div>
      <div className="site-nav__you">
        <StarsChip />
        <AccountButton />
      </div>
    </nav>
  );
}

/** Logging out empties the page until you are back, so a slip of the thumb only asks. */
function AccountButton() {
  const { email, logOut } = useAccount(), [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = window.setTimeout(() => setSure(false), 5000);
    return () => window.clearTimeout(t);
  }, [sure]);
  return email
    ? <button type="button" className="site-nav__account" onClick={() => { if (sure) void logOut(); setSure(!sure); }} title={sure ? "Your Finiboos stay safe in your account" : email} aria-live="polite">{sure ? "Yes, log out" : "Log out"}</button>
    : <Link className="site-nav__account" to="/start?login=1">Log in</Link>;
}
