/** The app, which isn't out yet: six Finiboos at once, each living something different that a person can link. */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { LETTERS_OPEN } from "../LetterBox";

export function HomeApp() {
  const film = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  // The still picture stays until the film really runs, so a phone that saves power never shows a play button.
  useEffect(() => {
    const v = film.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    v.muted = true;
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); }, { rootMargin: "200px" });
    seen.observe(v);
    return () => seen.disconnect();
  }, []);

  return (
    <section className="home-app" aria-labelledby="home-app">
      <h2 id="home-app">Finiboo app coming soon</h2>
      <div className="home-app__film">
        <picture>
          <source media="(max-width: 820px)" srcSet="/app/linked-tall.webp" width={800} height={1240} />
          <img src="/app/linked-wide.webp" width={1600} height={720} loading="lazy" alt="Six Finiboos: one sheltering from a storm, one at a football match, one in the heat, one in the snow, and two in gardens where the flowers follow the market" />
        </picture>
        <video ref={film} className={playing ? "is-on" : undefined} onPlaying={() => setPlaying(true)} muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1}>
          <source media="(max-width: 820px)" src="/app/linked-tall.mp4" type="video/mp4" />
          <source src="/app/linked-wide.mp4" type="video/mp4" />
        </video>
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
  if (state === "done") return <p className="home-app__form" role="status">
      <span>You're on the list.</span>
      {/* That list gets one email. Letters are a separate yes. */}
      {LETTERS_OPEN && <Link className="fb-button" to="/letters" state={{ email }}>Get letters from Finiboos too</Link>}
    </p>;
  return (
    <form className="home-app__form" onSubmit={(e) => void send(e)}>
      <input type="email" required maxLength={254} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" aria-label="Your email, for one message when the app is out" />
      <button className="fb-button" disabled={state === "sending"}>Tell me</button>
      {state === "failed" && <small role="alert">That didn't save. Check the address, or try again in a while.</small>}
    </form>
  );
}
