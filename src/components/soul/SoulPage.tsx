/** Choosing what a Finiboo cares about, and the moment it moves in. Turn the ring, pick one, say which, then press and hold. */
import { countOnce } from "../../lib/visits";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { linkFailed } from "../../game/meet";
import { roster } from "../../game/run/roster";
import { clanColor } from "../../lib/clanColor";
import { moodSourceById, plain, readLink, type MoodReading } from "../../lib/moodSources";
import { remember } from "../../state/diaryStore";
import { displayFiniName, useFiniNames } from "../../state/finiNamesStore";
import { useFiniRecords } from "../../state/finiRecords";
import { recordFor, useDojoCareer } from "../../state/dojoStore";
import { moodLinkFor, useMoodLinks, type MoodLink } from "../../state/moodLinkStore";
import { skip } from "../../state/askLove";
import { keepEdge } from "../../world/edge";
import { inkOf } from "../../world/soul";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import { arrive, keepPicture, settled } from "./arrival";
import { SoulScene, timesFor, type Step } from "./SoulScene";
import { SOULS, under } from "./souls";
import { askFor } from "../three/football/teams";
import { Find } from "./Find";
import "./soul.css";

const HOLD = 1500; // ms
/** With nothing to hold: long enough to see what today is, then it goes in by itself. */
const GLANCE = 900, GOES_IN = 1100;
const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** `given`: they have already said what they love, so there is no ring and nothing to hold. */
export default function SoulPage({ tokenId, given }: { tokenId: number; given?: MoodLink }) {
  useFiniNames((s) => s.namesByToken);
  const fini = roster.find((f) => f.tokenId === tokenId), name = displayFiniName(fini ?? { tokenId, name: `Finiboo ${tokenId}` }), home = `/fini/${tokenId}`, go = useNavigate();
  const still = useMemo(() => matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  // Starts at what it has now.
  const [front, setFront] = useState(() => Math.max(0, SOULS.findIndex((s) => s.id === (given ?? moodLinkFor(tokenId))?.sourceId)));
  const turn = useRef(front), hold = useRef(0);
  const [step, setStep] = useState<"choose" | "ask" | "hold" | "moment">(given ? "hold" : "choose"), [all, setAll] = useState(false);
  const [link, setLink] = useState<MoodLink | null>(null), [reading, setReading] = useState<MoodReading | null>(null), [failed, setFailed] = useState(false);
  const team = (link ?? given)?.config.team, sport = (team ? askFor(team).sport : null) ?? reading?.game?.sport; // known before the scores are in, for the teams we know
  const souls = useMemo(() => SOULS.map((s) => under(s, reading?.weather, sport)), [reading?.weather, sport]), soul = souls[front];
  const [seen, setSeen] = useState(""), [leaving, setLeaving] = useState(false), heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (step !== "choose") heading.current?.focus({ preventScroll: true }); }, [step]);

  const old = useFiniRecords((s) => s.records[tokenId]), cups = recordFor(useDojoCareer(), tokenId);
  const record = useRef({ wins: 0, losses: 0, draws: 0 });
  record.current = { wins: (old?.wins ?? 0) + cups.won, losses: (old?.losses ?? 0) + cups.fought - cups.won, draws: old?.draws ?? 0 };

  // ---- the ring
  const settle = useCallback(() => {
    turn.current = Math.round(turn.current);
    setFront(((turn.current % SOULS.length) + SOULS.length) % SOULS.length);
  }, []);
  const by = (n: number) => { turn.current = Math.round(turn.current) + n; settle(); };
  /** The short way round. */
  const to = (i: number) => { let d = (i - turn.current) % SOULS.length; if (d > SOULS.length / 2) d -= SOULS.length; if (d < -SOULS.length / 2) d += SOULS.length; turn.current += d; settle(); };
  const drag = useRef<{ x: number; from: number; id: number; far: number; v: number; at: number } | null>(null);
  const down = (e: PointerEvent) => { if (step === "choose") drag.current = { x: e.clientX, from: turn.current, id: e.pointerId, far: 0, v: 0, at: e.timeStamp }; };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const was = turn.current;
    d.far = Math.max(d.far, Math.abs(e.clientX - d.x));
    if (d.far > 8 && !e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
    turn.current = d.from - (e.clientX - d.x) / Math.min(190, innerWidth * 0.32);
    d.v = (turn.current - was) / Math.max(1, e.timeStamp - d.at);
    d.at = e.timeStamp;
    setFront(((Math.round(turn.current) % SOULS.length) + SOULS.length) % SOULS.length);
  };
  const up = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.far > 8) { if (e.timeStamp - d.at < 90) turn.current += Math.max(-1.6, Math.min(1.6, d.v * 140)); settle(); }
    else window.setTimeout(settle, 0); // a ball that was tapped has asked for the ring to turn by now
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === "Escape") { if (all) setAll(false); else if (step === "ask" || step === "hold") again(); return; }
    if (step !== "choose" || all) return;
    if (e.key === "ArrowRight") by(1); else if (e.key === "ArrowLeft") by(-1);
  };

  // ---- today, for the ones that need no question
  const [peek, setPeek] = useState<{ id: string; r: MoodReading } | null>(null), resolve = useCallback((l: MoodLink) => readLink(l, { tokenId, gameRecord: record.current }), [tokenId]);
  useEffect(() => {
    if (soul.ask || step !== "choose") return;
    let live = true;
    const t = window.setTimeout(() => resolve({ sourceId: soul.id, config: {} }).then((r) => { if (live && !linkFailed(r.headline)) setPeek({ id: soul.id, r }); }, () => {}), 260);
    return () => { live = false; window.clearTimeout(t); };
  }, [soul, step, resolve]);
  const told = reading ?? (peek?.id === soul.id ? peek.r : null), shown = useMemo(() => ({ ...told, sport }), [told, sport]);

  const asked = useRef(0);
  const look = (config: Record<string, string>) => {
    const l = { sourceId: soul.id, config }, mine = ++asked.current;
    setLink(l);
    setReading(null);
    setFailed(false);
    setStep("hold");
    resolve(l).then((r) => { if (mine === asked.current) { setReading(r); setFailed(linkFailed(r.headline)); } }, () => { if (mine === asked.current) setFailed(true); });
  };
  const [itself, setItself] = useState(!!given);
  useEffect(() => { if (given) look(given.config); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const again = () => { setItself(false); asked.current++; hold.current = 0; setReading(null); setLink(null); setFailed(false); setStep(step === "hold" && soul.ask ? "ask" : "choose"); };

  // ---- the moment
  const left = useRef(false);
  const leave = useCallback(() => {
    if (left.current) return;
    left.current = true;
    setLeaving(true);
    window.setTimeout(() => go(home, { replace: !!given }), still ? 200 : 650); // Back must not play it again
  }, [go, home, still, given]);
  const begin = () => {
    if (!link || !reading || failed || step === "moment") return;
    hold.current = 1;
    useMoodLinks.getState().setLink(tokenId, link);
    void countOnce("spark");
    skip(); // answered
    keepEdge(tokenId, link, reading);
    remember("link", "", inkOf(link.sourceId, reading), [tokenId]);
    arrive(tokenId, link.sourceId, reading, clanColor(fini?.clan));
    setStep("moment");
  };
  const start = useRef(begin);
  start.current = begin;
  useEffect(() => {
    if (!itself || step !== "hold" || !reading || failed) return;
    const from = performance.now() + GLANCE;
    let frame = 0;
    const tick = (t: number) => {
      hold.current = still ? 0 : Math.max(0, Math.min(1, (t - from) / GOES_IN));
      if (t - from >= GOES_IN) start.current(); else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [itself, step, reading, failed, still]);
  // However the picture is getting on, nobody waits here for ever.
  useEffect(() => {
    if (step !== "moment") return;
    const t = window.setTimeout(leave, timesFor(still).done * 1000 + 9000);
    return () => window.clearTimeout(t);
  }, [step, still, leave]);
  // Walked away half way through, by the browser's own button: there is no arriving.
  useEffect(() => () => { if (!left.current) settled(); }, []);

  const credit = reading?.credit ?? moodSourceById(soul.id)?.credit, scene: Step = step === "ask" ? "hold" : step;
  return (
    <main className="soul" data-step={step} data-seen={seen || undefined} data-leaving={leaving || undefined} style={{ "--mid": soul.sky[1], "--low": soul.sky[2], "--glow": soul.sky[3], "--deep": soul.sky[0], "--line": `color-mix(in srgb, ${soul.sky[0]} 45%, #0b1030)` } as CSSProperties} onKeyDown={keys}>
      <div className="soul__scene" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <ArenaErrorBoundary fallback={null} resetKey={tokenId}>
          <SoulScene tokenId={tokenId} souls={souls} front={front} turn={turn} step={scene} hold={hold} told={shown} still={still} onStep={setSeen} onPhoto={keepPicture} onDone={leave} />
        </ArenaErrorBoundary>
      </div>
      <div className="soul__bank" aria-hidden="true" />

      {step !== "moment" && !all && <header className="soul__top">
        <h1>{step === "choose" ? `Give ${name} a spark` : soul.name}</h1>
        {step === "choose" && <p key={soul.id} className="soul__wants">{soul.wants}</p>}
      </header>}

      {step === "choose" && !all && (
        <section className="soul__panel" aria-label="What to link to">
          <div className="soul__pick">
            <button type="button" className="soul__turn" aria-label="The one before" onClick={() => by(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg></button>
            <div aria-live="polite"><h2>{soul.name}</h2><p>{peek?.id === soul.id ? peek.r.now ?? soul.line : soul.line}</p></div>
            <button type="button" className="soul__turn" aria-label="The next one" onClick={() => by(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg></button>
          </div>
          <button type="button" className="fb-button soul__go" onClick={() => (soul.ask ? setStep("ask") : look({}))}>This one</button>
          <div className="soul__quiet"><button type="button" onClick={() => setAll(true)}>See all {SOULS.length}</button><Link to={home}>Not now</Link></div>
        </section>
      )}
      {step === "choose" && all && (
        <section className="soul__all" aria-label="Everything you can link to">
          <ul>{SOULS.map((s, i) => <li key={s.id}><button type="button" autoFocus={i === front} aria-current={i === front || undefined} onClick={() => { to(i); setAll(false); }}>{s.name}</button></li>)}</ul>
          <button type="button" className="soul__back" onClick={() => setAll(false)}>Back to the ring</button>
        </section>
      )}

      {step === "ask" && soul.ask && (
        <section className="soul__panel soul__panel--ask">
          <h2 ref={heading} tabIndex={-1}>{soul.ask.question}</h2>
          {soul.id === "bigday" ? <BigDay onPick={look} /> : <Find ask={soul.ask} onPick={(c) => look(c.config)} />}
          <div className="soul__quiet"><button type="button" onClick={again}>Something else</button></div>
        </section>
      )}

      {step === "hold" && (
        <section className="soul__panel" aria-live="polite">
          <h2 ref={heading} tabIndex={-1}>{failed ? "I looked everywhere. Nothing." : reading ? brief(reading.now ?? plain(reading.headline)) : `${name} is looking`}</h2>
          {failed ? <button type="button" className="fb-button soul__go" onClick={again}>Try another</button> : !itself && <Hold hold={hold} still={still} ready={!!reading} label={`Hold to let ${soul.ask ? "it" : soul.it} in`} onDone={begin} />}
          <div className="soul__quiet">{!failed && <button type="button" onClick={again}>Something else</button>}{credit && <a href={credit.href} target="_blank" rel="noreferrer">{credit.words}</a>}</div>
        </section>
      )}

      {step === "moment" && (
        <>
          <p className="soul__words" role="status">{!seen ? "" : seen === "gone" ? "Shh." : `${name} can feel ${soul.id === "wonder" || soul.id === "bigday" || soul.ask ? shortly(reading) : soul.it} now.`}</p>
          <button type="button" className="soul__skip" onClick={leave}>Skip</button>
        </>
      )}
      <div className="soul__veil" aria-hidden="true" />
    </main>
  );
}
/** Room for two lines under the glass. The rest comes home with it. */
const brief = (said: string) => said.length > 70 ? said.match(/^.+?[.!?](?= )/)?.[0] ?? said : said;
const shortly = (r: MoodReading | null) => (r?.subject ?? "it").replace(/^The /, "the ");

/** Fills while you hold it, and empties if you let go. Enter, Space and screen readers only have to press. */
function Hold({ hold, ready, still, label, onDone }: { hold: { current: number }; ready: boolean; still: boolean; label: string; onDone: () => void }) {
  const at = useRef<HTMLButtonElement>(null), held = useRef(false), done = useRef(onDone), [early, setEarly] = useState(false), pressed = useRef(0);
  done.current = onDone;
  useEffect(() => {
    if (!ready) return;
    let was = performance.now(), frame = 0, over = false;
    const tick = (t: number) => {
      const d = Math.min(60, t - was);
      was = t;
      hold.current = Math.max(0, Math.min(1, hold.current + (held.current ? d / HOLD : -d / 500)));
      at.current?.style.setProperty("--held", String(hold.current));
      if (hold.current >= 1 && !over) { over = true; held.current = false; done.current(); return; }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); held.current = false; if (hold.current < 1) hold.current = 0; };
  }, [ready, hold]);
  const off = () => { if (held.current && performance.now() - pressed.current < 700) setEarly(true); held.current = false; };
  return (
    <button ref={at} type="button" className="fb-button soul__go soul__hold" disabled={!ready} onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); held.current = true; pressed.current = performance.now(); setEarly(false); }} onPointerUp={off} onPointerCancel={off} onLostPointerCapture={off}
      onClick={(e) => { if (e.detail === 0 || still) done.current(); }}>
      <span>{!ready ? "One second" : early ? "Keep holding" : label}</span>
    </button>
  );
}

function BigDay({ onPick }: { onPick: (config: Record<string, string>) => void }) {
  const [what, setWhat] = useState(""), [date, setDate] = useState("");
  return (
    <form className="soul__find soul__day" onSubmit={(e) => { e.preventDefault(); if (date) onPick({ what: what.trim() || "The big day", date }); }}>
      <input value={what} onChange={(e) => setWhat(e.target.value)} placeholder="Last exam, a gig, my birthday" aria-label="What it is" autoComplete="off" maxLength={40} />
      <input type="date" value={date} min={day(0)} max={day(730)} onChange={(e) => setDate(e.target.value)} aria-label="When it is" required />
      <button className="fb-button soul__go" disabled={!date}>That's the day</button>
    </form>
  );
}
