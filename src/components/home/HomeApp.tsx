/** The app, which isn't out yet: your Finiboo on a phone's home screen, in whatever weather you press. */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabase";

const SKIES = [["sun", "Sun"], ["rain", "Rain"], ["snow", "Snow"], ["storm", "Storm"], ["night", "Night"]] as const;

export function HomeApp() {
  const [sky, setSky] = useState(0);
  const [chosen, setChosen] = useState(false);
  const [near, setNear] = useState(false);
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setNear(e.isIntersecting));
    seen.observe(box.current!);
    return () => seen.disconnect();
  }, []);
  // The weather turns by itself until somebody picks one.
  useEffect(() => {
    if (chosen || !near || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setSky((s) => (s + 1) % SKIES.length), 3200);
    return () => window.clearInterval(t);
  }, [chosen, near]);

  return (
    <section ref={box} className="home-app" aria-labelledby="home-app">
      <div className="home-app__words">
        <h2 id="home-app">Your favourite, on your home screen</h2>
        <p>The Finiboo app is coming soon. Yours stands outside in your weather all day, and goes to sleep when it's late.</p>
        <div className="home-app__skies" role="group" aria-label="Weather on the phone">
          {SKIES.map(([id, name], i) => <button key={id} type="button" aria-pressed={i === sky} onClick={() => { setChosen(true); setSky(i); }}>{name}</button>)}
        </div>
        <SignUp />
      </div>
      <div className="home-app__phone" role="img" aria-label="A phone with a Finiboo on its home screen">
        {SKIES.map(([id], i) => <img key={id} src={`/app/${id}.webp`} width={640} height={1348} alt="" loading="lazy" className={i === sky ? "is-on" : undefined} />)}
      </div>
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
  if (state === "done") return <p className="home-app__done" role="status">You're on the list. We'll send one email when it's out.</p>;
  return (
    <form className="home-app__form" onSubmit={(e) => void send(e)}>
      <input type="email" required maxLength={254} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" aria-label="Your email" />
      <button className="fb-button" disabled={state === "sending"}>Tell me when</button>
      <small role={state === "failed" ? "alert" : undefined}>{state === "failed" ? "That didn't save. Check the address, or try again in a while." : <>One email when it's out, and nothing else. <a href="/privacy">Privacy</a></>}</small>
    </form>
  );
}
