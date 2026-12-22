/** Home-page banner for visitors who haven't signed in: one floating booster
 *  pack. Tapping it leads to /start, where they sign up (or log in), rip the
 *  pack and claim their first Fini. */
import { Link } from "react-router-dom";
import "../pages/start.css"; // shared booster-pack look
import "./ripPackBanner.css";

export function RipPackBanner() {
  return (
    <section className="rip-banner">
      <Link to="/start?login=1" className="rip-banner__pack" aria-label="Tear open a pack to claim your Fini">
        <div className="booster-pack">
          <div className="booster-pack__top">TEAR HERE ✂</div>
          <div className="booster-pack__body">
            <span className="booster-pack__tag">SERIES 1</span>
            <div className="booster-pack__emblem" aria-hidden="true">✨</div>
            <div className="booster-pack__logo">fini</div>
            <div className="booster-pack__stars">10 random cards · keep 3</div>
          </div>
        </div>
      </Link>
      <div className="rip-banner__text">
        <h2>Tear to claim your Fini!</h2>
        <p>Ten random Finis inside. Keep your favourite three, and pick your best bud.</p>
        <Link to="/start?login=1" className="rip-banner__cta">
          Tear to begin →
        </Link>
        <span className="rip-banner__fine">Free. Sign up or log in with Google or email.</span>
      </div>
    </section>
  );
}
