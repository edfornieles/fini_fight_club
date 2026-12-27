/** /letters: ask for letters, and the page the email's link opens. The link's token sits after a #, so it stays out of
 *  server logs, and joining takes a press, because some mail programs open every link by themselves. */
import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { askLetters, LetterBox, LetterNight, LETTERS_OPEN } from "../components/LetterBox";
import { FooterSection } from "../components/FooterSection";

export function LettersPage() {
  const { hash, state } = useLocation();
  if (!LETTERS_OPEN) return <Navigate to="/" replace />;
  return (
    <main className="letters-page">
      {hash.length > 1 ? <Confirm yes={hash.slice(1)} /> : <LetterBox start={(state as { email?: string } | null)?.email} />}
      <FooterSection />
    </main>
  );
}

function Confirm({ yes }: { yes: string }) {
  const [state, setState] = useState<"" | "sending" | "done" | "old" | "failed">("");
  async function join() {
    setState("sending");
    const status = await askLetters({ yes });
    setState(status === 200 ? "done" : status === 410 ? "old" : "failed");
  }
  if (state === "done") return (
    <LetterNight>
      <div role="status"><h1 id="letters">You're on the list</h1><p>The next letter is yours. Until then, Twix has gone back to counting.</p></div>
      <p><Link className="fb-button" to="/fini/1004">Meet Twix</Link></p>
    </LetterNight>
  );
  if (state === "old") return (
    <LetterNight>
      <div role="status"><h1 id="letters">That link has run out</h1><p>They only last three days. Ask for a new one and it comes straight away.</p></div>
      <p><Link className="fb-button" to="/letters">Ask again</Link></p>
    </LetterNight>
  );
  return (
    <LetterNight>
      <h1 id="letters">Shall we write to you?</h1>
      <p>About once a month, one of the Finiboos will send you a letter.</p>
      <p><button className="fb-button" disabled={state === "sending"} onClick={() => void join()}>Yes, write to me</button></p>
      {state === "failed" && <p role="alert">That didn't save. Try again in a while.</p>}
    </LetterNight>
  );
}
