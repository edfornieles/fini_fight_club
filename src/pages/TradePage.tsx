/**
 * Swap with a friend (`/trade`): 1-for-1 swaps by private link only.
 * Reached from My Collection, or straight from a friend's link (`/trade#offer=<id>`).
 * `/trade?give=<id>` starts an offer with that card already picked.
 */
import { countOnce } from "../lib/visits";
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { CardOpen } from "../components/cards/CardOpen";
import { FiniCard } from "../components/cards/FiniCard";
import { brightest } from "../components/cards/signs";
import type { Act } from "../components/cards/SwapFx";
import { flyTo, SwapTray } from "../components/cards/SwapTray";
import { ArenaErrorBoundary } from "../components/three/ArenaErrorBoundary";
import { ELEMENTS, elementsOf } from "../world/cards";
import { ordinary, roster, type Fini } from "../game/run/roster";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { displayFiniName } from "../state/finiNamesStore";
import { offerFromHash, offerLink, type Offer } from "../state/tradeLinks";
import { rarityForFini } from "../lib/packRarity";
import { askTrade, closeOffer, openOffer, sendTrade, useTradeMat } from "../state/tradeMat";
import { everyone, useVisitors } from "../state/visitors";
import { SignInDialog } from "../components/SignInDialog";
import "../styles/finiboo.css";
import "./collection.css";
import "./trade.css";

const SwapPlay = lazy(() => import("../components/cards/SwapPlay"));
const SwapStage = lazy(() => import("../components/cards/SwapStage"));
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const byId = new Map<number, Fini>(roster.map((f) => [f.tokenId, f]));

/** The whole page while a swap goes through. It stays until they have seen enough of who they got. */
function Swapped({ gave, got, onClose }: { gave: number; got: number; onClose: () => void }) {
  const [here, setHere] = useState(still), mine = byId.get(got)!;
  // Nobody is kept waiting for a picture that can't be drawn.
  useEffect(() => { const late = setTimeout(() => setHere(true), 6000); return () => clearTimeout(late); }, []);
  const arrive = () => setHere(true);
  return (
    <main className={`cards-page swap-stage${here ? " is-here" : ""}`} style={{ "--glow": ELEMENTS[brightest(elementsOf(mine))].color } as CSSProperties}>
      {here && (
        <div className="swap-stage__got" role="status">
          <h2>{mine.name} is yours</h2>
          <FiniCard fini={mine} alive />
          <p>{byId.get(gave)?.name} has gone to your friend.</p>
          <button type="button" className="fb-button" onClick={onClose}>Done</button>
        </div>
      )}
      {!still() && <ArenaErrorBoundary fallback={null}><Suspense fallback={null}><SwapPlay gave={gave} got={got} onBurst={arrive} /></Suspense></ArenaErrorBoundary>}
    </main>
  );
}

/** Where the cards are drawn if they can't be 3D, and until they are. */
function FlatCard({ id }: { id: number | null }) {
  return id ? <FiniCard fini={byId.get(id)!} tilt /> : <FiniCard fini={roster[0]} back />;
}

type Pair = [number | null, number | null];

/** The first screen: two cards, their light, and what to say and do about them. */
function Room({ ids, act, title, children, actions, onCard, labels, onBurst, dark }: {
  ids: Pair; act?: Act; title: string; children?: ReactNode; actions?: ReactNode;
  onCard?: (side: 0 | 1) => void; labels?: [string, string]; onBurst?: () => void;
  /** Nothing to say while the cards whirl. */ dark?: boolean;
}) {
  const spot = useRef<HTMLDivElement>(null), [ready, setReady] = useState(false), [startsDark] = useState(act !== "rest");
  const colour = (id: number | null, none: string) => (id ? ELEMENTS[brightest(elementsOf(byId.get(id)!))].color : none);
  return (
    <section className={`swap-room${ready ? " is-3d" : ""}${dark ? " is-whirling" : ""}${startsDark ? " starts-dark" : ""}${act === "rest" && onCard ? " is-choosing" : ""}`} style={{ "--one": colour(ids[0], "#ff6fbd"), "--two": colour(ids[1], "#3fb4f5") } as CSSProperties}>
      <i className="swap-room__one" /><i className="swap-room__two" /><i className="swap-room__dark" />
      <ArenaErrorBoundary fallback={null}><Suspense fallback={null}><SwapStage ids={ids} act={act} still={still()} spot={spot} onReady={() => setReady(true)} onBurst={() => onBurst?.()} /></Suspense></ArenaErrorBoundary>
      <div className="swap-room__words" role="status"><h1>{title}</h1>{children}</div>
      <div ref={spot} className="swap-spot">
        {([0, 1] as const).map((side) => onCard
          ? <button key={side} type="button" aria-label={labels?.[side]} onClick={() => onCard(side)}><FlatCard id={ids[side]} /></button>
          : <div key={side}><FlatCard id={ids[side]} /></div>)}
      </div>
      <div className="swap-room__do">{actions}</div>
    </section>
  );
}

/** The last word before a swap. It can't be pressed by a second tap on the button that was there before it. */
function Sure({ yes, busy, onYes, onNo }: { yes: string; busy: boolean; onYes: () => void; onNo: () => void }) {
  const [soon, setSoon] = useState(true);
  useEffect(() => { const t = setTimeout(() => setSoon(false), 900); return () => clearTimeout(t); }, []);
  return (
    <>
      <button type="button" className="fb-button swap-yes" disabled={soon || busy} onClick={onYes}><span>{busy ? "One moment" : yes}</span></button>
      <button type="button" className="swap-quiet" disabled={busy} onClick={onNo}>Not yet</button>
    </>
  );
}

const DAY = 24 * 60 * 60 * 1000;

export function TradePage() {
  const { id: accountId, starters, bench } = useAccount();
  const { bestBud, load: loadBud } = useBestBud();
  useEffect(() => loadBud(accountId ?? null), [accountId, loadBud]);
  // Coming from halfway down My Collection, start at the top.
  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, []);
  const [params] = useSearchParams();
  const [pickedGive, setPickedGive] = useState<number | null>(Number(params.get("give")) || null);
  const [requested, setWant] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  // A friend's link: remember the offer, then tidy the address so a refresh or a copied URL doesn't carry it.
  const { hash, pathname } = useLocation();
  const navigate = useNavigate();
  const incoming = offerFromHash(hash);
  useEffect(() => {
    if (!incoming) return;
    openOffer(incoming);
    navigate(pathname, { replace: true });
  }, [incoming, navigate, pathname]);
  const [signing, setSigning] = useState(false);
  const mat = useTradeMat();
  const locked = mat.online && (mat.busy || !mat.ready);

  const owned = [...(starters ?? []), ...bench];
  const offerable = owned.filter((id) => id !== bestBud).map((id) => byId.get(id)).filter((f): f is Fini => !!f);
  const give = pickedGive && pickedGive !== bestBud && owned.includes(pickedGive) ? pickedGive : null;
  const want = requested && !owned.includes(requested) ? requested : null;
  const mine = mat.offers.filter((o) => o.mine), waiting = mine.filter((o) => !o.said), answered = mine.filter((o) => o.said);
  const invite = mat.linked?.status === "open" ? mat.offers.find((o) => o.id === mat.linked?.id) : undefined;
  const canSwap = !!invite && owned.includes(invite.want) && !owned.includes(invite.give) && invite.want !== bestBud;

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }

  const [copied, setCopied] = useState<string | null>(null);
  // On a phone the link goes straight to whoever they pick.
  const canShare = typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches;
  async function copyLink(id: string) {
    const link = offerLink(id, location.origin);
    try {
      await navigator.clipboard.writeText(link);
      void countOnce("link");
      setCopied(id);
      setTimeout(() => setCopied(null), 2600);
    } catch {
      flash("Your browser won't copy it. Press and hold the link below instead.");
    }
  }
  async function shareLink(id: string) {
    try {
      await navigator.share({ title: "Swap Finiboos with me", url: offerLink(id, location.origin) });
      void countOnce("link");
    } catch (e) {
      // Closing the phone's own list of friends isn't a problem.
      if ((e as Error).name !== "AbortError") await copyLink(id);
    }
  }

  const [shake, setShake] = useState<{ give: number; want: number } | null>(null);
  // Dev-only: /trade?shakedemo=swap plays a finished swap without trading.
  useEffect(() => {
    const demo = import.meta.env.DEV && new URLSearchParams(location.search).get("shakedemo");
    if (demo && starters) setShake({ give: starters[1], want: starters[2] });
  }, [starters]);
  // A friend said yes, just now or while they were away: they see it happen too.
  const latest = mat.activity[0], news = !!latest && mat.unread && Date.now() - +new Date(latest.at) < 3 * DAY;
  useEffect(() => {
    if (news && byId.has(latest.sent) && byId.has(latest.received)) setShake({ give: latest.sent, want: latest.received });
    // Once for each swap: `news` is only true until it has been seen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latest?.id]);

  /** The last question before anything is sent. */
  const [sure, setSure] = useState<{ give: number; want: number; listing?: string } | null>(null);
  const [sending, setSending] = useState(false);
  /** One of your open offers, on the stage. `fresh`: it has only just been made. */
  const [shown, setShown] = useState<{ id: string; fresh?: boolean; whirling?: boolean } | null>(null);
  const [side, setSide] = useState<0 | 1>(give ? 1 : 0);
  const [reading, setReading] = useState<{ id: number; side?: 0 | 1 } | null>(null);
  const flying = useRef(false);
  // A friend's cards lie face down for a moment, then turn over.
  const inviteId = invite?.id, [turnedOver, setTurnedOver] = useState<string | null>(null);
  useEffect(() => {
    if (!inviteId) return;
    const t = setTimeout(() => setTurnedOver(inviteId), still() ? 0 : 1100);
    return () => clearTimeout(t);
  }, [inviteId]);
  const toTop = () => window.scrollTo({ top: 0, behavior: still() ? "instant" : "smooth" });

  async function goAhead() {
    if (!sure) return;
    const { give: giving, want: wanted, listing } = sure;
    setSending(true);
    const result = await askTrade({ action: listing ? "accept" : "list", listing, giving, wanted });
    setSending(false);
    setSure(null);
    if (!result) return flash("We couldn't confirm that. Check your cards before you try again.");
    setPickedGive(null);
    setWant(null);
    setSide(0);
    if (listing) return setShake({ give: giving, want: wanted });
    const made = result.offers.find((o) => o.mine && o.give === giving && o.want === wanted);
    if (made) setShown({ id: made.id, fresh: true, whirling: !still() });
  }

  const [taking, setTaking] = useState(false);
  /** Takes a card back out of an open offer. The offer stays on the page until the server says it has gone. */
  async function takeBack(o: Offer) {
    setTaking(true);
    const result = await askTrade({ action: "cancel", listing: o.id });
    setTaking(false);
    if (!result || result.offers.some((x) => x.id === o.id)) return flash("That didn't go through, so your offer is still open. Try again in a moment.");
    setShown(null);
    if (!o.said && result.cards.includes(o.give)) flash(`${nameOf(o.give)} is back. The link you sent has stopped working.`);
  }

  /** What they turned down, and whether their friend has heard. It stays up after the offer itself has gone. */
  const [refused, setRefused] = useState<{ offer: Offer; why: NonNullable<Offer["said"]>; told?: boolean } | null>(null);
  async function sayNo(o: Offer, why: NonNullable<Offer["said"]>) {
    setRefused({ offer: o, why });
    closeOffer();
    const told = !!(await askTrade({ action: why === "favourite" ? "favourite" : "decline", listing: o.id }));
    setRefused((r) => (r?.offer.id === o.id ? { ...r, told } : r));
  }
  // A swap they can never say yes to is turned down for them, so their friend's card isn't left waiting.
  const never = !invite || turnedOver !== invite.id ? null : owned.includes(invite.give) ? "have" : invite.want === bestBud && owned.includes(invite.want) ? "favourite" : null;
  useEffect(() => {
    if (never && invite) void sayNo(invite, never);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [never, inviteId]);

  async function pick(id: number, card?: HTMLElement) {
    if (flying.current) return;
    const to = document.querySelectorAll<HTMLElement>(".swap-spot > *")[side]?.getBoundingClientRect();
    if (!to || to.bottom < to.height / 2 + 64) toTop();
    else if (card && !still()) {
      flying.current = true;
      await flyTo(card, to);
      flying.current = false;
    }
    if (side) setWant(id);
    else setPickedGive(id);
    if (side ? !give : !want) setSide(side ? 0 : 1);
    else toTop();
  }

  const out = useVisitors();
  const nameOf = (id: number) => { const f = byId.get(id); return f ? displayFiniName(f) : ""; };
  // Somebody to show to a person who can't swap yet.
  const lovely = ordinary.find((f) => !owned.includes(f.tokenId))?.tokenId ?? roster[0].tokenId;
  if (!starters)
    return (
      <main className="cards-page swap-page">
        <Room ids={mat.linked ? [null, null] : [roster[1].tokenId, roster[6].tokenId]} act={mat.linked ? "pull" : undefined} title={mat.linked ? "A friend sent you a swap" : "Swap with a friend"}
          actions={<Link to="/" className="fb-button">Open a pack</Link>}>
          <p>{mat.linked ? "Open your first pack and log in, and it will be waiting here." : "Open your first pack, so you have someone to swap."}</p>
        </Room>
      </main>
    );

  // While a swap goes through nothing else is on the page.
  if (shake) return <Swapped gave={shake.give} got={shake.want} onClose={() => { setShake(null); setShown(null); window.scrollTo({ top: 0, behavior: "instant" }); }} />;

  const why = "Swaps need an account, so your cards are safe while you wait. It's free.";
  if (!mat.signed)
    return (
      <main className="cards-page swap-page">
        <Room ids={mat.linked ? [null, null] : [bestBud ?? owned[0], lovely]} act={mat.linked ? "pull" : undefined} title={mat.linked ? "A friend sent you a swap" : "Swap with a friend"}
          actions={<button type="button" className="fb-button" onClick={() => setSigning(true)}>Log in to swap</button>}>
          <p>{mat.linked ? "Log in to turn the cards over. It will be waiting here." : why}</p>
        </Room>
        {signing && <SignInDialog why={why} onClose={() => setSigning(false)} />}
      </main>
    );

  const offer = shown && mine.find((o) => o.id === shown.id);
  const quiet = (text: string, go: () => void, disabled = false) => <button type="button" className="swap-quiet" disabled={disabled} onClick={go}>{text}</button>;
  const both = (o: Offer) => `${nameOf(o.give)} for ${byId.get(o.want)?.name}`;
  const readOne = (ids: Pair) => (at: 0 | 1) => { const id = ids[at]; if (id) setReading({ id }); };
  const read = (ids: Pair): [string, string] => [0, 1].map((i) => (ids[i] ? `Read ${nameOf(ids[i]!)}'s card` : "Face down")) as [string, string];
  const note = (toast || mat.error) && <p className="swap-note" role="alert">{toast ?? mat.error}</p>;

  const no = (o: Offer) => o.said === "have" ? `Your friend already has ${nameOf(o.give)}` : o.said === "favourite" ? `${byId.get(o.want)?.name} is your friend's favourite` : "Your friend said no";

  let room: ReactNode, choosing = false;
  if (sure) {
    const ids: Pair = [sure.give, sure.want], [from, to] = [sure.give, sure.want].map((id) => rarityForFini(byId.get(id)!));
    room = (
      <Room ids={ids} act="ask" title={sure.listing ? "Swap now?" : "Make this offer?"}
        actions={<Sure yes={sure.listing ? "Yes, swap" : "Yes, make it"} busy={sending} onYes={() => void goAhead()} onNo={() => setSure(null)} />}>
        <p>You give {nameOf(sure.give)} #{sure.give} and get {byId.get(sure.want)?.name} #{sure.want}. {sure.listing ? "" : "A friend with your link can accept while you're away. "}Completed swaps are final.</p>
        {from.stars > to.stars && <p className="swap-note">{nameOf(sure.give)} is {from.label} and {byId.get(sure.want)?.name} is only {to.label}. You'd be giving away the rarer card.</p>}
      </Room>
    );
  } else if (offer?.said) {
    const ids: Pair = [offer.give, offer.want];
    room = (
      <Room ids={ids} act="rest" onCard={readOne(ids)} labels={read(ids)} title={no(offer)}
        actions={<button type="button" className="fb-button" disabled={taking} onClick={() => void takeBack(offer)}>{taking ? "One moment" : "OK"}</button>}>
        <p>{nameOf(offer.give)} is free to offer again. The old link has stopped working.</p>
        {note}
      </Room>
    );
  } else if (offer) {
    const ids: Pair = [offer.give, offer.want];
    room = (
      <Room ids={ids} act={shown.whirling ? "seal" : "sealed"} dark={shown.whirling} onBurst={() => setShown({ id: offer.id, fresh: true })} onCard={readOne(ids)} labels={read(ids)}
        title={shown.fresh ? "Now send it to your friend" : both(offer)}
        actions={
          <>
            {canShare && <button type="button" className="fb-button" onClick={() => void shareLink(offer.id)}>Send the link</button>}
            <button type="button" className={canShare ? "swap-quiet" : "fb-button"} onClick={() => void copyLink(offer.id)}>{copied === offer.id ? "Copied" : "Copy the link"}</button>
            {quiet("Make another", () => { setShown(null); setSide(0); })}
            {quiet(taking ? "Taking it back" : "Cancel this offer", () => void takeBack(offer), taking)}
            <input className="swap-link" readOnly value={offerLink(offer.id, location.origin)} aria-label="The link" onFocus={(e) => e.target.select()} />
          </>
        }>
        <p>{shown.fresh ? "" : "Waiting for your friend to say yes. "}Only someone with the link can see it, and the first person to accept gets the swap, so don't post it in public.</p>
        {note}
      </Room>
    );
  } else if (refused) {
    const { offer: o, why, told } = refused, ids: Pair = [o.want, o.give], theirs = byId.get(o.give)?.name;
    room = (
      <Room ids={ids} act="rest" onCard={readOne(ids)} labels={read(ids)}
        title={why === "have" ? `You already have ${theirs}` : why === "favourite" ? `${nameOf(o.want)} stays with you` : "You said no"}
        actions={<button type="button" className="fb-button" onClick={() => setRefused(null)}>Make your own offer</button>}>
        <p>{why === "favourite" ? `They asked for ${nameOf(o.want)}, your favourite. ` : ""}{told === undefined ? "Telling your friend." : told ? `Your friend has been told, and can offer ${theirs} again.` : "We couldn't tell your friend, so let them know. They can cancel the offer to get their card back."}</p>
      </Room>
    );
  } else if (mat.linked) {
    const open = !!invite && turnedOver === invite.id, ids: Pair = open ? [invite.want, invite.give] : [null, null];
    const gone = mat.linked.status === "gone";
    room = gone ? (
      <Room ids={[null, null]} act="rest" title="That swap has finished" actions={<button type="button" className="fb-button" onClick={closeOffer}>Make your own offer</button>}>
        <p>Someone has already said yes to it, or it isn't on offer any more.</p>
      </Room>
    ) : (
      <Room ids={ids} act="pull" onCard={readOne(ids)} labels={read(ids)}
        title={!open ? "A friend sent you a swap" : canSwap ? `${nameOf(invite.want)} for ${byId.get(invite.give)?.name}?` : `Your friend offers ${byId.get(invite.give)?.name}`}
        actions={open && (
          <>
            {canSwap && <button type="button" className="fb-button" disabled={locked} onClick={() => setSure({ give: invite.want, want: invite.give, listing: invite.id })}>Swap</button>}
            {quiet("No thanks", () => void sayNo(invite, "no"))}
            {!canSwap && quiet("Close", closeOffer)}
          </>
        )}>
        {open && <p>{canSwap ? `You give ${nameOf(invite.want)} and ${byId.get(invite.give)?.name} is yours.`
          : `They want ${byId.get(invite.want)?.name}. You need that card to accept. If you find it, open the link again.`}</p>}
        {note}
      </Room>
    );
  } else {
    choosing = true;
    const offered = waiting.find((o) => o.give === give);
    room = (
      <Room ids={[give, want]} act={give && want ? "pull" : "rest"}
        title={give && want ? `${nameOf(give)} for ${byId.get(want)?.name}` : give ? `${nameOf(give)} for who?` : want ? `Who for ${byId.get(want)?.name}?` : "Swap with a friend"}
        onCard={(at) => { const id = [give, want][at]; setSide(at); if (id) setReading({ id, side: at }); }}
        labels={[give ? `You give ${nameOf(give)}` : "Choose who you give", want ? `You get ${byId.get(want)?.name}` : "Choose who you'd get"]}
        actions={offered ? <button type="button" className="fb-button" disabled={taking} onClick={() => void takeBack(offered)}>{taking ? "Taking it back" : `Take ${nameOf(offered.give)} back`}</button>
          : give && want && <button type="button" className="fb-button" disabled={locked} onClick={() => setSure({ give, want })}>Make the offer</button>}>
        <p>{offered ? `${nameOf(give!)} is already in an open offer.` : give && want ? "Your medals and memories stay with you." : side ? "Choose someone your friend has." : "Choose one of yours to give."}</p>
        {note}
      </Room>
    );
  }

  return (
    <main className="cards-page swap-page">
      {room}
      {choosing && (
        <SwapTray side={side} onSide={setSide} chosen={side ? want : give} onPick={(id, card) => void pick(id, card)}
          empty={side ? "You have everyone there is." : "Nobody to give yet. Your favourite always stays with you, so open another pack first."}
          choices={side ? everyone(out, (id) => owned.includes(id)).filter((f) => !owned.includes(f.tokenId)).map((fini) => ({ fini })) : offerable.map((fini) => ({ fini, not: waiting.some((o) => o.give === fini.tokenId) ? "Offered" : undefined }))} />
      )}
      {!sure && (mine.length > 0 || mat.activity.length > 0) && (
        <div className="swap-after">
          {answered.length > 0 && (
            <section>
              <header><h2>Not this time</h2></header>
              <div className="swap-pairs">
                {answered.map((o) => (
                  <button key={o.id} type="button" aria-pressed={offer?.id === o.id} onClick={() => { setShown({ id: o.id }); toTop(); }}>
                    <span><FiniCard fini={byId.get(o.give)!} /><FiniCard fini={byId.get(o.want)!} /></span>
                    <b>{no(o)}</b>
                  </button>
                ))}
              </div>
            </section>
          )}
          {waiting.length > 0 && (
            <section>
              <header><h2>Waiting for a friend</h2>{quiet("Check for news", () => void sendTrade(), mat.busy)}</header>
              <div className="swap-pairs">
                {waiting.map((o) => (
                  <button key={o.id} type="button" aria-pressed={offer?.id === o.id} onClick={() => { setShown({ id: o.id }); toTop(); }}>
                    <span><FiniCard fini={byId.get(o.give)!} /><FiniCard fini={byId.get(o.want)!} /></span>
                    <b>{both(o)}</b>
                  </button>
                ))}
              </div>
            </section>
          )}
          {mat.activity.length > 0 && (
            <section>
              <header><h2>Swapped</h2></header>
              <div className="swap-pairs is-done">
                {mat.activity.slice(0, 3).map((a) => byId.has(a.received) && (
                  <div key={a.id}>
                    <FiniCard fini={byId.get(a.received)!} />
                    <p><b>{byId.get(a.received)?.name} joined</b>{byId.get(a.sent)?.name} left. {new Date(a.at).toLocaleDateString(undefined, { day: "numeric", month: "long" })}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
      {reading && (
        <CardOpen slot={{ fini: byId.get(reading.id)!, have: owned.includes(reading.id) }} onClose={() => setReading(null)}>
          {reading.side !== undefined && <div className="card-open__do"><button type="button" className="fb-button fb-button--light" onClick={() => { if (reading.side) setWant(null); else setPickedGive(null); setSide(reading.side!); setReading(null); }}>Choose someone else</button></div>}
        </CardOpen>
      )}
    </main>
  );
}
