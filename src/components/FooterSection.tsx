import { Link } from "react-router-dom";
import "../styles/finiboo.css";
import "./footer.css";

export function FooterSection() {
  return (
    <footer className="site-foot">
      <div className="site-foot__hello">
        <img src="/finiboo-logo.svg" alt="Finiboo" width={241} height={60} />
        {/* Points from the logo to the address under it. */}
        <svg viewBox="0 0 84 76" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 18C24 2 56 2 71 23 81 38 76 58 61 68M51 55 61 68 76 61" /></svg>
        <p>Got questions? <a href="mailto:help@fini.boo">Contact us</a></p>
      </div>
      <div className="site-foot__small">
        <span>© 2026 ed fornieles studios, ltd.</span>
        <Link to="/terms">Terms and Conditions</Link>
        <Link to="/privacy">Privacy Policy</Link>
      </div>
    </footer>
  );
}
