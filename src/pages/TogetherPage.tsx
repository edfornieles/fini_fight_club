/** /together: one Finiboo looked after by you and a friend. /together?try has both of you on one device.
 *  The private part of the link travels after the #, so it never reaches a web server or our visit counts. */
import { lazy, Suspense, useCallback, useEffect, useState, type ComponentType } from "react";
import { Link } from "react-router-dom";
import { ArenaErrorBoundary } from "../components/three/ArenaErrorBoundary";
import { InviteArrives } from "../components/postcard/InviteArrives";
import { SendInvite } from "../components/postcard/SendPostcard";
import { SignInDialog } from "../components/SignInDialog";
import { roster } from "../game/run/roster";
import { currentPhase } from "../lib/daylight";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { displayFiniName } from "../state/finiNamesStore";
import * as keep from "../together/keep";
import { type Calm, CALMS, type Deed } from "../together/pal";
import { Pair } from "../together/Pair";
import type { StageProps } from "../together/stage";
import { type Note } from "../together/talk";
import { callFor, CALM_WORDS, inviteFor, nickOf } from "../together/words";
import "../styles/finiboo.css";
import "../components/home/home.css";
import "../together/together.css";

const Scene = lazy(() => import("../together/PalScene"));
const Stage: ComponentType<StageProps> = (p) => <ArenaErrorBoundary fallback={null} resetKey={p.fini}><Suspense fallback={null}><Scene {...p} /></Suspense></ArenaErrorBoundary>;
/** While the card is open: two living scenes at once are too much for a phone. */
const Nothing = () => null;
const nameOf = (fini: number) => displayFiniName(roster.find((f) => f.tokenId === fini) ?? { tokenId: fini, name: `Finiboo ${fini}` });
const night = () => currentPhase() === "night";

export function TogetherPage() {
  return new URLSearchParams(location.search).has("try") ? <TryIt /> : <Together />;
}

/** Both friends on one device. Nothing leaves it. */
function TryIt() {
  const [all, setAll] = useState(keep.pretend.load), [me, setMe] = useState(0), [open, setOpen] = useState(false);
  const change = (f: (p: keep.Pretend) => keep.Pretend) => setAll((was) => { const p = f(was); keep.pretend.save(p); return p; });
  const mark = (list: number[], seat: number) => list.map((s, i) => (i === seat ? Date.now() : s));
  const swap = (to: number) => { if (to === me) return; change((p) => ({ ...p, seen: mark(p.seen, me), read: open ? mark(mark(p.read, me), to) : p.read })); setMe(to); };
  const say = async (kind: Note["kind"], text: string, to?: string) => change((p) => ({ ...p, notes: [...p.notes, { id: crypto.randomUUID(), seat: me, kind, text, to, at: Date.now() }], read: mark(p.read, me) }));
  return (
    <Pair pal={all.pal} me={me} name={nameOf(all.pal.fini)} since={all.seen[me]} Stage={Stage} night={night()}
      onDo={(d: Deed) => change((p) => ({ ...p, pal: { ...p.pal, deeds: [...p.pal.deeds, d] } }))} onCall={() => swap(me ? 0 : 1)}
      news={all.notes.some((n) => n.seat !== me && n.at > all.read[me])} onTalk={(on) => { setOpen(on); change((p) => ({ ...p, read: mark(p.read, me) })); }}
      talking={open ? { notes: all.notes, off: false, mineOff: false, onSend: say, onHush: async () => { throw new Error("There's nobody else here to switch off"); },
        onUnsay: async (id) => change((p) => ({ ...p, notes: p.notes.map((n) => (n.id === id ? { ...n, text: null, gone: true } : n)) })) } : null}
      above={<div className="pair__seats" role="group" aria-label="Who you are">You're {all.pal.friends.map((f) => <button key={f.seat} type="button" aria-pressed={me === f.seat} onClick={() => swap(f.seat)}>{nickOf(all.pal, f.seat)}</button>)}</div>} />
  );
}

const SEEN = "fini.together.seen";
const seen = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(SEEN) ?? "{}") ?? {}; } catch { return {}; } };
const READ = "fini.together.read";
const readAt = (pal: string) => { try { return Number(localStorage.getItem(`${READ}.${pal}`)) || 0; } catch { return 0; } };
const LINK = "fini.together.link", CODE = "fini.together.code";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** Which Finiboo is asking goes in front of the #, so the picture in the chat can be of it. The private part never does. */
const linkFor = (code: string, fini: number) => `${location.origin}/together${fini ? `?from=${fini}` : ""}#${code}`;
async function share(text: string) {
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); return true; } } catch { /* closed the share sheet */ }
  return false;
}

function Together() {
  const { id, email, starters, bench } = useAccount(), signedIn = !!id && !!email;
  // Kept while they sign in, which leaves the page and comes back without the #.
  const [code, keepCode] = useState(() => { try { const c = location.hash.slice(1) || sessionStorage.getItem(CODE) || ""; if (UUID.test(c)) { sessionStorage.setItem(CODE, c); return c; } } catch { /* blocked */ } return UUID.test(location.hash.slice(1)) ? location.hash.slice(1) : ""; });
  const setCode = (c: string) => { try { sessionStorage.removeItem(CODE); } catch { /* blocked */ } keepCode(c); };
  const [asked, setAsked] = useState<{ fini: number | null; taken: Calm[] } | null | undefined>(undefined), [pals, setPals] = useState<keep.Shared[] | null>(null), [at, setAt] = useState("");
  const [knack, setKnack] = useState<Calm | null>(null), [asking, setAsking] = useState(false), [wrong, setWrong] = useState(""), [note, setNote] = useState(""), [opened] = useState(seen);
  const [leaving, setLeaving] = useState(false), [card, setCard] = useState<{ fini: number; link: string } | null>(null), [yes, setYes] = useState(false), [may, setMay] = useState<boolean | null>(null), [talk, setTalk] = useState<keep.Heard | null>(null), [open, setOpen] = useState(false);
  const { bestBud, load: loadBud } = useBestBud(), [ours, setOurs] = useState<number | null | undefined>(undefined);
  useEffect(() => loadBud(id ?? null), [id, loadBud]);
  const have = [...(starters ?? []), ...bench], who = ours === undefined ? (bestBud && have.includes(bestBud) ? bestBud : have[0] ?? null) : ours;

  const load = useCallback(() => keep.mine().then((p) => { setPals(p); setWrong(""); }, () => setWrong("This page can't reach the Finiboos just now. Try again in a minute.")), []);
  useEffect(() => { if (code) void keep.lookAt(code).then(setAsked, () => setWrong("That link couldn't be checked. Try again in a minute.")); }, [code]);
  useEffect(() => { if (signedIn) void keep.canStart().then(setMay, () => setWrong("This page can't reach the Finiboos just now. Try again in a minute.")); }, [signedIn, id]);
  // It looks for news while you're looking at it, and not otherwise.
  useEffect(() => {
    if (!signedIn) return;
    const look = () => { if (document.visibilityState === "visible") void load(); };
    look();
    const t = setInterval(look, 8000);
    document.addEventListener("visibilitychange", look);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", look); };
  }, [signedIn, load]);
  const pal = pals?.find((p) => p.id === at) ?? pals?.find((p) => p.born) ?? pals?.[0];
  useEffect(() => { if (!pal?.born) return; return () => { try { localStorage.setItem(SEEN, JSON.stringify({ ...seen(), [pal.id]: Date.now() })); } catch { /* blocked */ } }; }, [pal?.id, pal?.born]);
  // While the window is open it listens more often.
  const palId = pal?.id, hear = useCallback(async () => { if (palId) { setTalk(await keep.talk(palId)); try { localStorage.setItem(`${READ}.${palId}`, String(Date.now())); } catch { /* blocked */ } } }, [palId]);
  useEffect(() => {
    if (!open) return;
    const listen = () => { if (document.visibilityState === "visible") void hear().catch(() => { /* next time */ }); };
    listen();
    const t = setInterval(listen, 3000);
    return () => clearInterval(t);
  }, [open, hear]);

  const go = (f: () => Promise<void>) => () => { setNote(""); f().catch((e: Error) => setNote(/fetch|network/i.test(e.message) ? "That didn't go through. Try again." : `${e.message}.`)); };
  const start = go(async () => { const w = await keep.begin(knack!, who); try { localStorage.setItem(`${LINK}.${w.id}`, w.code); } catch { /* blocked */ } setAt(w.id); await load(); });
  const send = (which: string, fini: number) => go(async () => {
    let c = ""; try { c = localStorage.getItem(`${LINK}.${which}`) ?? ""; } catch { /* blocked */ }
    if (!UUID.test(c) || !(await keep.lookAt(c))) { c = await keep.inviteAgain(which); try { localStorage.setItem(`${LINK}.${which}`, c); } catch { /* blocked */ } }
    // One you can already see asks on a card of its own. One that hasn't hatched has no face yet, so its link goes in words.
    if (fini) setCard({ fini, link: linkFor(c, fini) }); else if (await share(inviteFor(linkFor(c, fini)))) setNote("Copied. Send it to one friend.");
  });
  const comeIn = go(async () => { const which = await keep.join(code, knack!); setYes(true); if (asked?.fini) await new Promise((r) => setTimeout(r, 1800)); history.replaceState(null, "", "/together"); setYes(false); scrollTo(0, 0); setCode(""); setAt(which); await load(); });
  const sending = card && <SendInvite fini={card.fini} link={card.link} onClose={() => setCard(null)} />;
  const pick = (off: Calm[]) => (
    <fieldset><legend>What are you good at?</legend>{CALMS.map((c) => <button key={c} type="button" aria-pressed={knack === c} disabled={off.includes(c)} onClick={() => setKnack(c)}>{CALM_WORDS[c].does}</button>)}</fieldset>
  );
  const door = <>{asking && <SignInDialog onClose={() => setAsking(false)} />}<button type="button" className="fb-button" onClick={() => setAsking(true)}>Sign in</button></>;
  const ask = (h: string, p: string, rest: React.ReactNode) => <main className="pal-ask"><img src="/finiboo-logo.svg" alt="" /><h1>{h}</h1><p>{p}</p>{rest}{note && <p role="status">{note}</p>}</main>;

  if (wrong && !pals) return ask("Back in a moment", wrong, null);
  if (code) {
    if (asked === undefined) return ask("One moment", "Checking your link.", null);
    if (!asked) return ask("This link has been used", "Each link is for one friend. Ask them for a new one.", <Link className="fb-button" to="/">Go home</Link>);
    const say = signedIn ? <>{pick(asked.taken)}<button type="button" className="fb-button" disabled={!knack || yes} onClick={comeIn}>{asked.fini ? "I'll help" : "Open it"}</button></> : door;
    return asked.fini ? <InviteArrives fini={asked.fini} yes={yes}><div className="pal-ask__in">{say}{note && <p role="status">{note}</p>}</div></InviteArrives>
      : ask("A friend wants to bring up a Finiboo with you", "It hatches when you say yes, and you'll meet it together. It lives with both of you.", say);
  }
  if (!signedIn) return ask("Bring up a Finiboo with a friend", "This isn't open to everyone yet. If a friend has sent you a link, use that. If you're already in, sign in.", door);
  if (!pals) return ask("One moment", "Finding your Finiboo.", null);
  if (!pal && may === null) return ask("One moment", "Finding your Finiboo.", null);
  if (!pal && !may) return ask("Not open yet", "A few people are trying this first. If one of them is a friend, ask them for a link.", <Link className="fb-button" to="/">Go home</Link>);
  if (!pal) return ask("Bring up a Finiboo with a friend", "Pick what you're good at when it's upset. Your friend picks something else.", <>{have.length > 0 && <label className="pal-ask__who">Who needs looking after?<select value={who ?? ""} onChange={(e) => setOurs(e.target.value ? Number(e.target.value) : null)}>{have.map((f) => <option key={f} value={f}>{nameOf(f)}</option>)}<option value="">A new one, for both of us</option></select></label>}{pick([])}<button type="button" className="fb-button" disabled={!knack} onClick={start}>Make a link for one friend</button></>);
  if (!pal.born) return ask(pal.fini ? `${nameOf(pal.fini)} needs one more person` : "It hatches when your friend opens the link", "Only someone with your link can join, and it works once.", <><button type="button" className="fb-button" onClick={send(pal.id, pal.fini)}>Send the {pal.fini ? "invitation" : "link"}</button>{sending}</>);

  const other = pal.friends.find((f) => f.seat !== pal.me);
  return (
    <>
      <Pair pal={pal} me={pal.me} name={nameOf(pal.fini)} since={opened[pal.id] ?? 0} Stage={card ? Nothing : Stage} night={night()}
        onDo={(d) => { setPals((all) => all!.map((p) => (p.id === pal.id ? { ...p, deeds: [...p.deeds, d] } : p))); void keep.send(pal.id, d.what).catch((e: Error) => { setNote(`${e.message}.`); void load(); }); }}
        news={!open && pal.heard > readAt(pal.id)} onTalk={(on) => { setOpen(on); if (on) scrollTo(0, 0); else setTalk(null); }}
        talking={open ? { ...(talk ?? { notes: [], off: false, mineOff: false }), onSend: async (kind, text, to) => { await keep.tell(pal.id, kind, text, to); await hear(); }, onUnsay: async (n) => { await keep.unsay(n); await hear(); },
          onReport: keep.report, onHush: async (off) => { await keep.hush(pal.id, off); await hear(); } } : null}
        onCall={other && (() => void share(callFor(nameOf(pal.fini), `${location.origin}/together`)).then((c) => { if (c) setNote("Copied. Send it to them."); }))} />
      <section className="pal-part">
        {note && <p role="status">{note}</p>}
        {sending}{!other && may && <button type="button" onClick={send(pal.id, pal.fini)}>Ask a friend to look after it with you</button>}
        {other && (leaving ? <><p>You'll each keep {nameOf(pal.fini)}, and nothing more will pass between you. {nickOf(pal, other.seat)} won't be sent anything about it.</p>
          <button type="button" onClick={go(async () => { await keep.part(pal.id); setLeaving(false); await load(); })}>Go our own ways</button><button type="button" onClick={() => setLeaving(false)}>Stay</button></>
          : <button type="button" onClick={() => setLeaving(true)}>Stop sharing</button>)}
      </section>
    </>
  );
}
