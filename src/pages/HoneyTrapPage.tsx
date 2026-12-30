/** /honeytrap: Honey Trap, the micro drama with games in it. For 16 and over (ed, 29 December 2026), so it asks first, and only once.
 *  The game is a folder of its own (public/play), shown in a frame that fills the page. This side knows the player: what a game pays and the ways out. */
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LoopFilm } from "../components/home/LoopFilm";
import { agreed } from "../components/TermsGate";
import { askAgainIn, HONEY_STORY, honeyPay, type HoneyRound } from "../game/honeyPay";
import { HONEY_GAME, HONEY_PATH, HONEY_TOYS, honeyLink, PAIR_NAMES, pairHere, toBeat, TOYS_PATH } from "../lib/honeyTrap";
import { Play } from "../lib/honeyCount";
import { tellMe, wanted, wantToy, type Toy } from "../lib/softToys";
import { useAccount } from "../state/accountStore";
import { useDojoCareer } from "../state/dojoStore";
import { useVisitors } from "../state/visitors";
import "../styles/finiboo.css";
import "./honeyTrap.css";

type Host = { link: string; beat: number | null; done: (r: HoneyRound) => number; leave: () => void; wanted: Toy | null; wantToy: typeof wantToy; tellMe: typeof tellMe; /** Opens the soft toys. Done when they come back to the game. */ toys: () => Promise<void>; /** For the daily totals. */ count: (what: string) => void };
declare global { interface Window { honeyHost?: Host } }

/** On this device: "yes", or the year when they can be asked again. Never a date of birth. */
const KEY = "fini.honeytrap.16.v1";
type Answer = "yes" | "no" | null;
function kept(): Answer {
  try {
    const v = localStorage.getItem(KEY);
    return v === "yes" ? "yes" : v && new Date().getFullYear() < Number(v) ? "no" : null;
  } catch { return null; }
}
const keep = (v: string) => { try { localStorage.setItem(KEY, v); } catch { /* blocked: known until the page closes */ } };

/** The Stars for a game just played, already on the account. Someone without a Finiboo yet has nowhere to keep them. */
function pay({ game, won }: HoneyRound): number {
  const account = useAccount.getState();
  if (!account.starters) return 0;
  if (game === "tower" && !won) return 0; // they climb until they win, so a fall mustn't use up one of the day's five
  let stars = 0;
  if (game === "story") {
    const once = `fini.account.${account.id ?? "guest"}.honeytrap`;
    try {
      if (localStorage.getItem(once)) return 0;
      localStorage.setItem(once, "1");
    } catch { return 0; }
    stars = HONEY_STORY;
  } else stars = honeyPay(won, useDojoCareer.getState().payRace());
  account.addStars(stars);
  return stars;
}

export function HoneyTrapPage() {
  const [answer, setAnswer] = useState(kept);
  useEffect(() => {
    const was = document.title;
    document.title = "Honey Trap | Finiboo";
    return () => { document.title = was; };
  }, []);
  if (answer === "yes") return <Game />;
  return (
    <main className="honey">
      <div className="honey__words">
        <Link to="/" className="honey__logo"><img src="/finiboo-logo.svg" alt="Finiboo" /></Link>
        <h1>Honey Trap</h1>
        {answer === "no" ? <NotYet /> : <Ask said={(again) => { keep(again === null ? "yes" : String(again)); if (again === null) agreed(); setAnswer(again === null ? "yes" : "no"); }} />}
      </div>
      <div className="honey__film"><LoopFilm at="/specials/honeytrap/" alt="Aliboo and Jenboo in front of a big moon, passing a chip between them" /></div>
    </main>
  );
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function Ask({ said }: { said: (again: number | null) => void }) {
  const beat = toBeat(useLocation().search), year = new Date().getFullYear();
  function answer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    said(askAgainIn(Number(d.get("month")), Number(d.get("year"))));
  }
  return (
    <form onSubmit={answer}>
      {beat !== null && <p className="honey__beat">Your friend got away with {beat.toLocaleString("en-GB")} chips.</p>}
      <p>When were you born?</p>
      <div className="honey__when">
        <label><span className="sr-only">Month</span><select name="month" required defaultValue=""><option value="" disabled>Month</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></label>
        <label><span className="sr-only">Year</span><select name="year" required defaultValue=""><option value="" disabled>Year</option>{Array.from({ length: 100 }, (_, i) => <option key={i}>{year - i}</option>)}</select></label>
      </div>
      <button className="fb-button">Continue</button>
      <p className="honey__fine">We don't keep the date. By playing you agree to <Link to="/terms">the terms</Link>.</p>
    </form>
  );
}

function NotYet() {
  const here = !!pairHere(useVisitors());
  return (
    <>
      <p>This one's for 16 and over.{here && ` ${PAIR_NAMES} can still turn up in your packs.`}</p>
      <div className="honey__when"><Link to="/collection#next-pack" className="fb-button">Open a pack</Link><Link to="/#rally" className="fb-button fb-button--light">Other games</Link></div>
    </>
  );
}

/** Whether this browser has the kind of 3D the game needs. Lets go of it at once: a phone only has a few. */
function canDraw() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch { return false; }
}

/** The game, and the soft toys' page over it. The game stays where it was underneath, so coming back finds the same card. Somebody who opens the
 *  toys' address by itself gets no game until they go to it. */
function Game() {
  const go = useNavigate(), { search, pathname } = useLocation(), frame = useRef<HTMLIFrameElement>(null), closed = useRef<(() => void) | null>(null);
  const toys = pathname.startsWith(TOYS_PATH), [playing, setPlaying] = useState(!toys);
  const [play] = useState(() => new Play());
  useEffect(() => {
    // Read from outside, so the game needn't know it's being counted. Between pages of its own it has no story for a moment.
    const game = () => { try { const w = frame.current?.contentWindow as { ready?: unknown; story?: { now?: { id?: string } } } | null | undefined; return { ready: !!w?.ready, part: w?.story?.now?.id }; } catch { return { ready: false, part: undefined }; } };
    if (!toys) play.opened(canDraw());
    const every = setInterval(() => { const g = game(), seen = !toys && document.visibilityState === "visible"; play.loading(g.ready, seen); play.tick(g.part, seen); }, 1000), send = () => { if (document.visibilityState === "hidden") play.send(); }, off = () => play.send();
    document.addEventListener("visibilitychange", send);
    window.addEventListener("pagehide", off);
    return () => { clearInterval(every); document.removeEventListener("visibilitychange", send); window.removeEventListener("pagehide", off); play.send(); };
  }, [play, toys]);
  useEffect(() => {
    if (toys) return;
    setPlaying(true);
    closed.current?.();
    closed.current = null;
    frame.current?.contentWindow?.focus();
  }, [toys]);
  useLayoutEffect(() => {
    window.honeyHost = {
      link: honeyLink(), beat: toBeat(search), done: (r) => { if (r.game === "story") play.once(r.won ? "won" : "lost"); return pay(r); }, leave: () => go(toys ? HONEY_PATH : "/", { replace: toys }),
      get wanted() { return wanted(); }, wantToy, tellMe,
      count: (what) => { if (what === "share" || what === "stuck" || what === "dropped") play.once(what); else if (what === "light") play.lighter(); },
      toys: () => new Promise<void>((back) => { play.once("want"); closed.current = back; go(TOYS_PATH + search); }),
    };
    return () => { delete window.honeyHost; };
  }, [search, go, toys, play]);
  return (
    <>
      {playing && <iframe ref={frame} src={HONEY_GAME} title="Honey Trap" allow="autoplay; web-share; clipboard-write" tabIndex={toys ? -1 : 0} aria-hidden={toys} onLoad={() => { if (!toys) frame.current?.contentWindow?.focus(); }} className="honey__game" />}
      {toys && <iframe src={HONEY_TOYS} title="Aliboo and Jenboo as soft toys" className="honey__game" />}
    </>
  );
}
