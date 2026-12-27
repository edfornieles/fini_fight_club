/** Asking for letters from Finiboos: the mailing list. The form sends one email with a link to /letters, and the button
 *  there puts the address on the list (api/letters.js). Shown only when the site is built with VITE_LETTERS=on. */
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import "../styles/finiboo.css";
import "./letterBox.css";

export const LETTERS_OPEN = import.meta.env.VITE_LETTERS === "on";

export const askLetters = (body: { email: string; old: boolean } | { yes: string }) =>
  fetch("/api/letters", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    .then((r) => r.status, () => 0);

/** Twix by night, and whatever is being said beside it. */
export function LetterNight({ children }: { children: React.ReactNode }) {
  return (
    <section className="letters" aria-labelledby="letters">
      <div className="letters__sky" aria-hidden="true"><img src="/cards/1004.webp" alt="" width={357} height={528} loading="lazy" /></div>
      <div className="letters__words">{children}</div>
    </section>
  );
}

export function LetterBox({ start = "" }: { start?: string }) {
  const [email, setEmail] = useState(start), [old, setOld] = useState(false);
  const [state, setState] = useState<"" | "sending" | "done" | "failed">("");
  async function send(e: FormEvent) {
    e.preventDefault();
    if (state === "sending") return;
    setState("sending");
    setState((await askLetters({ email, old })) === 200 ? "done" : "failed");
  }
  return (
    <LetterNight>
      {state === "done" ? (
        <div role="status">
          <h2 id="letters">Check your email</h2>
          <p>We've written to {email.trim()}. Press the button in it and you're on the list. If it isn't there in a few minutes, look in your spam.</p>
        </div>
      ) : (
        <>
          <h2 id="letters">Letters from Finiboos</h2>
          <p>About once a month, one of them writes to you about something it can't stop thinking about. It might mention what's new.</p>
          <form onSubmit={(e) => void send(e)}>
            <input type="email" required maxLength={254} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" aria-label="Your email" />
            <button className="fb-button" disabled={state === "sending"}>{state === "sending" ? "Sending" : "Write to me"}</button>
            <label><input type="checkbox" required checked={old} onChange={(e) => setOld(e.target.checked)} /><span>I'm 14 or over, or 16 or over if I live in the EU</span></label>
            {state === "failed" && <p role="alert">That didn't send. Check the address, or try again in a while.</p>}
          </form>
          <p className="letters__small">Stop whenever you like, with the link in every letter. <Link to="/privacy">Privacy policy</Link></p>
        </>
      )}
    </LetterNight>
  );
}
