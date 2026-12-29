/** /together: one Finiboo looked after by you and a friend. /together?try has both of you on one device.
 *  The private part of the link travels after the #, so it never reaches a web server or our visit counts. */
import { lazy, Suspense, useCallback, useEffect, useState, type ComponentType } from "react";
import { Link } from "react-router-dom";
import { ArenaErrorBoundary } from "../components/three/ArenaErrorBoundary";
import { SignInDialog } from "../components/SignInDialog";
import { roster } from "../game/run/roster";
import { currentPhase } from "../lib/daylight";
import { useAccount } from "../state/accountStore";
import { displayFiniName } from "../state/finiNamesStore";
import * as keep from "../together/keep";
import { type Calm, CALMS, type Deed } from "../together/pal";
import { Pair } from "../together/Pair";
import type { StageProps } from "../together/stage";
import { callFor, CALM_WORDS, inviteFor, nickOf } from "../together/words";
import "../styles/finiboo.css";
import "../components/home/home.css";
import "../together/together.css";

const Scene = lazy(() => import("../together/PalScene"));
const Stage: ComponentType<StageProps> = (p) => <ArenaErrorBoundary fallback={null} resetKey={p.fini}><Suspense fallback={null}><Scene {...p} /></Suspense></ArenaErrorBoundary>;
const nameOf = (fini: number) => displayFiniName(roster.find((f) => f.tokenId === fini) ?? { tokenId: fini, name: `Finiboo ${fini}` });
const night = () => currentPhase() === "night";

export function TogetherPage() {
  return new URLSearchParams(location.search).has("try") ? <TryIt /> : <Together />;
}

/** Both friends on one device. Nothing leaves it. */
function TryIt() {
  const [all, setAll] = useState(keep.pretend.load), [me, setMe] = useState(0);
  const put = (p: keep.Pretend) => { setAll(p); keep.pretend.save(p); };
  const swap = (to: number) => { if (to === me) return; put({ ...all, seen: all.seen.map((s, i) => (i === me ? Date.now() : s)) }); setMe(to); };
  return (
    <Pair pal={all.pal} me={me} name={nameOf(all.pal.fini)} since={all.seen[me]} Stage={Stage} night={night()}
      onDo={(d: Deed) => put({ ...all, pal: { ...all.pal, deeds: [...all.pal.deeds, d] } })} onCall={() => swap(me ? 0 : 1)}
      above={<div className="pair__seats" role="group" aria-label="Who you are">You're {all.pal.friends.map((f) => <button key={f.seat} type="button" aria-pressed={me === f.seat} onClick={() => swap(f.seat)}>{nickOf(all.pal, f.seat)}</button>)}</div>} />
  );
}

const SEEN = "fini.together.seen";
const seen = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(SEEN) ?? "{}") ?? {}; } catch { return {}; } };
const LINK = "fini.together.link", CODE = "fini.together.code";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const linkFor = (code: string) => `${location.origin}/together#${code}`;
async function share(text: string) {
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); return true; } } catch { /* closed the share sheet */ }
  return false;
}

function Together() {
  const { id, email } = useAccount(), signedIn = !!id && !!email;
  // Kept while they sign in, which leaves the page and comes back without the #.
  const [code, keepCode] = useState(() => { try { const c = location.hash.slice(1) || sessionStorage.getItem(CODE) || ""; if (UUID.test(c)) { sessionStorage.setItem(CODE, c); return c; } } catch { /* blocked */ } return UUID.test(location.hash.slice(1)) ? location.hash.slice(1) : ""; });
  const setCode = (c: string) => { try { sessionStorage.removeItem(CODE); } catch { /* blocked */ } keepCode(c); };
  const [taken, setTaken] = useState<Calm[] | null | undefined>(undefined), [pals, setPals] = useState<keep.Shared[] | null>(null), [at, setAt] = useState("");
  const [knack, setKnack] = useState<Calm | null>(null), [asking, setAsking] = useState(false), [wrong, setWrong] = useState(""), [note, setNote] = useState(""), [opened] = useState(seen);
  const [leaving, setLeaving] = useState(false);

  const load = useCallback(() => keep.mine().then((p) => { setPals(p); setWrong(""); }, () => setWrong("This page can't reach the Finiboos just now. Try again in a minute.")), []);
  useEffect(() => { if (code) void keep.lookAt(code).then((r) => setTaken(r ? r.taken : null), () => setWrong("That link couldn't be checked. Try again in a minute.")); }, [code]);
  // It looks for news while you're looking at it, and not otherwise.
  useEffect(() => {
    if (!signedIn) return;
    const look = () => { if (document.visibilityState === "visible") void load(); };
    look();
    const t = setInterval(look, 8000);
    document.addEventListener("visibilitychange", look);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", look); };
  }, [signedIn, load]);
  const pal = pals?.find((p) => p.id === at) ?? pals?.find((p) => p.fini) ?? pals?.[0];
  useEffect(() => { if (!pal?.fini) return; return () => { try { localStorage.setItem(SEEN, JSON.stringify({ ...seen(), [pal.id]: Date.now() })); } catch { /* blocked */ } }; }, [pal?.id, pal?.fini]);

  const go = (f: () => Promise<void>) => () => { setNote(""); f().catch((e: Error) => setNote(/fetch|network/i.test(e.message) ? "That didn't go through. Try again." : `${e.message}.`)); };
  const start = go(async () => { const w = await keep.begin(knack!); try { localStorage.setItem(`${LINK}.${w.id}`, w.code); } catch { /* blocked */ } setAt(w.id); await load(); });
  const send = (which: string) => go(async () => {
    let c = ""; try { c = localStorage.getItem(`${LINK}.${which}`) ?? ""; } catch { /* blocked */ }
    if (!UUID.test(c) || !(await keep.lookAt(c))) { c = await keep.inviteAgain(which); try { localStorage.setItem(`${LINK}.${which}`, c); } catch { /* blocked */ } }
    if (await share(inviteFor(linkFor(c)))) setNote("Copied. Send it to one friend.");
  });
  const comeIn = go(async () => { const which = await keep.join(code, knack!); history.replaceState(null, "", "/together"); setCode(""); setAt(which); await load(); });
  const pick = (off: Calm[]) => (
    <fieldset><legend>What are you good at?</legend>{CALMS.map((c) => <button key={c} type="button" aria-pressed={knack === c} disabled={off.includes(c)} onClick={() => setKnack(c)}>{CALM_WORDS[c].does}</button>)}</fieldset>
  );
  const door = <>{asking && <SignInDialog onClose={() => setAsking(false)} />}<button type="button" className="fb-button" onClick={() => setAsking(true)}>Sign in to begin</button></>;
  const ask = (h: string, p: string, rest: React.ReactNode) => <main className="pal-ask"><img src="/finiboo-logo.svg" alt="" /><h1>{h}</h1><p>{p}</p>{rest}{note && <p role="status">{note}</p>}</main>;

  if (wrong && !pals) return ask("Back in a moment", wrong, null);
  if (code) {
    if (taken === undefined) return ask("One moment", "Checking your link.", null);
    if (!taken) return ask("This link has been used", "Each link is for one friend. Ask them for a new one.", <Link className="fb-button" to="/together" onClick={() => setCode("")}>Start your own</Link>);
    return ask("A friend wants to bring up a Finiboo with you", "It hatches when you say yes, and you'll meet it together. It lives with both of you.", signedIn ? <>{pick(taken)}<button type="button" className="fb-button" disabled={!knack} onClick={comeIn}>Open it</button></> : door);
  }
  if (!signedIn) return ask("Bring up a Finiboo with a friend", "You both look after the same one. When one of you winds it up, the other has to step in.", door);
  if (!pals) return ask("One moment", "Finding your Finiboo.", null);
  if (!pal) return ask("Bring up a Finiboo with a friend", "Pick what you're good at when it's upset. Your friend picks something else.", <>{pick([])}<button type="button" className="fb-button" disabled={!knack} onClick={start}>Make a link for one friend</button></>);
  if (!pal.fini) return ask("It hatches when your friend opens the link", "Only someone with your link can join, and it works once.", <><button type="button" className="fb-button" onClick={send(pal.id)}>Send the link</button></>);

  const other = pal.friends.find((f) => f.seat !== pal.me);
  return (
    <>
      <Pair pal={pal} me={pal.me} name={nameOf(pal.fini)} since={opened[pal.id] ?? 0} Stage={Stage} night={night()}
        onDo={(d) => { setPals((all) => all!.map((p) => (p.id === pal.id ? { ...p, deeds: [...p.deeds, d] } : p))); void keep.send(pal.id, d.what, d.extra).catch((e: Error) => { setNote(`${e.message}.`); void load(); }); }}
        onCall={other && (() => void share(callFor(nameOf(pal.fini), `${location.origin}/together`)).then((c) => { if (c) setNote("Copied. Send it to them."); }))} />
      <section className="pal-part">
        {note && <p role="status">{note}</p>}
        {!other && <button type="button" onClick={send(pal.id)}>Ask a friend to look after it with you</button>}
        {other && (leaving ? <><p>You'll each keep {nameOf(pal.fini)}, and nothing more will pass between you. {nickOf(pal, other.seat)} won't be sent anything about it.</p>
          <button type="button" onClick={go(async () => { await keep.part(pal.id); setLeaving(false); await load(); })}>Go our own ways</button><button type="button" onClick={() => setLeaving(false)}>Stay</button></>
          : <button type="button" onClick={() => setLeaving(true)}>Stop sharing</button>)}
      </section>
    </>
  );
}
