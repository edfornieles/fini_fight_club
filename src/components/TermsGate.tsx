/** Shown once, until accepted (kept in localStorage): who Finiboo is for, and that nothing in it is worth money. */
import { useState } from "react";
import { Link } from "react-router-dom";
import "../styles/finiboo.css";
import "./termsGate.css";

const KEY = "cute_tos_accepted_v1";
/** For a page that has just asked how old they are itself. */
export const agreed = () => { try { localStorage.setItem(KEY, "1"); } catch { /* blocked */ } };

export function TermsGate() {
  const [accepted, setAccepted] = useState(() => {
    try { return localStorage.getItem(KEY) === "1"; } catch { return true; }
  });
  if (accepted) return null;

  function accept() {
    agreed();
    setAccepted(true);
  }

  return (
    <div className="terms-gate">
      <div role="dialog" aria-modal="true" aria-labelledby="terms-title">
        <h2 id="terms-title">Before you start</h2>
        <p>Finiboo is free to play and made for people of 14 and over. Stars are part of the game and never worth real money.</p>
        <button type="button" className="fb-button" onClick={accept}>I'm 14 or over</button>
        <Link to="/terms">Read the terms</Link>
      </div>
    </div>
  );
}
