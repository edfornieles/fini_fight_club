/** The app, which isn't out yet: six Finiboos at once, each living something different that a person can link. */
import { useState, type FormEvent } from "react";
import { LoopFilm } from "./LoopFilm";
import { supabase } from "../../lib/supabase";

export function HomeApp() {
  return (
    <section className="home-app" aria-labelledby="home-app">
      <h2 id="home-app">Finiboo app coming soon</h2>
      <div className="home-app__film">
        <LoopFilm at="/app/linked-" lazy ahead="200px" alt="Six Finiboos: one sheltering from a storm, one at a football match, one in the heat, one in the snow, and two in gardens where the flowers follow the market" />
      </div>
      <SignUp />
    </section>
  );
}

function SignUp() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"" | "sending" | "done" | "failed">("");
  async function send(e: FormEvent) {
    e.preventDefault();
    setState("sending");
    const { error } = await supabase.rpc("app_news_join", { address: email });
    setState(error ? "failed" : "done");
  }
  if (state === "done") return <p className="home-app__form" role="status">You're on the list.</p>;
  return (
    <form className="home-app__form" onSubmit={(e) => void send(e)}>
      <input type="email" required maxLength={254} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" aria-label="Your email, for one message when the app is out" />
      <button className="fb-button" disabled={state === "sending"}>Tell me</button>
      {state === "failed" && <small role="alert">That didn't save. Check the address, or try again in a while.</small>}
    </form>
  );
}
