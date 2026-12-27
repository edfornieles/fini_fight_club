/**
 * Swap with a friend (`/trade`): 1-for-1 swaps by private link only.
 * Reached from My Collection, or straight from a friend's link (`/trade#offer=<id>`).
 * `/trade?give=<id>` starts an offer with that card already picked.
 */
import { Fragment, lazy, Suspense, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { CardPicker } from "../components/cards/CardPicker";
import { FiniCard } from "../components/cards/FiniCard";
import { brightest } from "../components/cards/signs";
import { ArenaErrorBoundary } from "../components/three/ArenaErrorBoundary";
import { ELEMENTS, elementsOf } from "../world/cards";
import { roster, type Fini } from "../game/run/roster";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { displayFiniName } from "../state/finiNamesStore";
import { offerFromHash, offerLink, type Offer } from "../state/tradeLinks";
import { closeOffer, openOffer, sendTrade, useTradeMat } from "../state/tradeMat";
import { SignInDialog } from "../components/SignInDialog";
import "../styles/finiboo.css";
import "./collection.css";

const SwapPlay = lazy(() => import("../components/cards/SwapPlay"));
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

/** One side of a new offer: a card, or the empty pocket to press for one. */
function Choose({ who, empty, note, onChoose }: { who: number | null; empty: string; note: string; onChoose: () => void }) {
  return who ? <><FiniCard key={who} fini={byId.get(who)!} tilt /><button type="button" className="swap-quiet" onClick={onChoose}>Change</button></>
    : <button type="button" className="swap__empty" onClick={onChoose}><b>{empty}</b><span>{note}</span></button>;
}

function Deal({ offer, labels, children }: { offer: Offer; labels: [string, string]; children: ReactNode }) {
  return (
    <div className="swap">
      {[offer.give, offer.want].map((id, i) => (
        <Fragment key={id}>
          {i === 1 && <span>for</span>}
          <div className="swap__side"><b>{labels[i]}</b><FiniCard fini={byId.get(id)!} tilt /></div>
        </Fragment>
      ))}
      <div className="swap__go">{children}</div>
    </div>
  );
}

export function TradePage() {
  const { id: accountId, starters, bench } = useAccount();
  const { bestBud, load: loadBud } = useBestBud();
  useEffect(() => loadBud(accountId ?? null), [accountId, loadBud]);
  // Coming from halfway down My Collection, start at the top.
  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, []);
  const [params] = useSearchParams();
  const [pickedGive, setPickedGive] = useState<number | null>(Number(params.get("give")) || null);
  const [requested, setWant] = useState<number | null>(null);
  const [choosing, setChoosing] = useState<"give" | "want" | null>(null);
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
  const missing = roster.filter((f) => !owned.includes(f.tokenId));
  const give = pickedGive && pickedGive !== bestBud && owned.includes(pickedGive) ? pickedGive : null;
  const want = requested && !owned.includes(requested) ? requested : null;
  const mine = mat.offers.filter((o) => o.mine);
  const invite = mat.linked?.status === "open" ? mat.offers.find((o) => o.id === mat.linked?.id) : undefined;
  const canSwap = !!invite && owned.includes(invite.want) && !owned.includes(invite.give) && invite.want !== bestBud;

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }

  async function copyLink(id: string) {
    const link = offerLink(id, location.origin);
    try {
      await navigator.clipboard.writeText(link);
      flash("Link copied. Send it to a friend you know.");
    } catch {
      window.prompt("Copy this link and send it to a friend:", link);
    }
  }

  const [shake, setShake] = useState<{ give: number; want: number; swap: boolean } | null>(null);
  // Dev-only: /trade?shakedemo=swap|post plays the handshake without trading.
  useEffect(() => {
    const demo = import.meta.env.DEV && new URLSearchParams(location.search).get("shakedemo");
    if (demo && starters) setShake({ give: starters[1], want: starters[2], swap: demo === "swap" });
  }, [starters]);
  async function confirmTrade(giving: number, wanted: number, listing?: string) {
    const a = byId.get(giving)!,
      b = byId.get(wanted)!;
    const prompt = listing ? "Swap now?" : "Make this offer? A friend with your link can accept while you’re away.";
    if (
      !window.confirm(
        prompt +
          "\nGive " +
          displayFiniName(a) +
          " #" +
          giving +
          " for " +
          b.name +
          " #" +
          wanted +
          ". Completed swaps are final.",
      )
    )
      return;
    if (await sendTrade({ action: listing ? "accept" : "list", listing, giving, wanted })) {
      setPickedGive(null);
      setWant(null);
      flash(listing ? "That went through." : "Your offer is ready. Copy its link and send it to a friend.");
      // The new offer's link is what they need next, so bring it into view.
      const showLink = () => {
        if (!listing) setTimeout(() => document.getElementById("open-offers")?.scrollIntoView({ block: "start" }), 50);
      };
      if (listing) return setShake({ give: giving, want: wanted, swap: true });
      if (still()) return showLink();
      setShake({ give: giving, want: wanted, swap: false });
      setTimeout(() => {
        setShake(null);
        showLink();
      }, 2600);
    }
  }

  if (!starters)
    return (
      <main className="cards-page cards-page--empty">
        <h1>Swap with a friend</h1>
        <p>{mat.linked ? "A friend sent you a swap. Open your first pack and log in, and it will be waiting here." : "Open your first pack, so you have someone to swap."}</p>
        <Link to="/" className="fb-button">Open a pack</Link>
      </main>
    );

  // While a swap goes through nothing else is on the page.
  if (shake?.swap) return <Swapped gave={shake.give} got={shake.want} onClose={() => { setShake(null); window.scrollTo({ top: 0, behavior: "instant" }); }} />;
  if (shake)
    return (
      <main className="cards-page">
        <div className="swap-done" role="status" onClick={() => setShake(null)}>
          <h2>Ready to send</h2>
          <div><FiniCard fini={byId.get(shake.give)!} alive /></div>
        </div>
      </main>
    );

  const nameOf = (id: number) => { const f = byId.get(id); return f ? displayFiniName(f) : ""; };
  return (
    <main className="cards-page">
      {choosing === "give" && <CardPicker title="Who will you give?" from={offerable} onPick={setPickedGive} onClose={() => setChoosing(null)} />}
      {choosing === "want" && <CardPicker title="Who would you love?" from={missing} onPick={setWant} onClose={() => setChoosing(null)} />}
      <div className="cards-page__in is-swaps">
        <header className="swap-head">
          <h1>Swap with a friend</h1>
          <p>Offer one of yours for one you'd love, then send your friend the private link. <Link to="/collection">Back to your collection</Link></p>
        </header>

        {mat.error && <p role="alert" className="cards-news">{mat.error}</p>}
        {toast && <p className="cards-news" role="status">{toast}</p>}

        {!mat.signed ? (
          <section>
            <header><h2>Log in to swap</h2></header>
            <p>{mat.linked ? "A friend sent you a swap. Log in and it will be waiting here." : "Swaps need an account, so your cards are safe while you wait. It's free."}</p>
            <div className="swap__go is-alone" style={{ marginTop: 20 }}><button type="button" className="fb-button" onClick={() => setSigning(true)}>Log in</button></div>
            {signing && <SignInDialog why="Swaps need an account, so your cards are safe while you wait. It's free." onClose={() => setSigning(false)} />}
          </section>
        ) : (
          <>
            {mat.linked && !invite && (
              <p className="cards-news" role="status">
                {mat.linked.status === "gone" ? "That swap has finished. Your friend cancelled it, or it was already taken." : "Finding your friend's offer."}{" "}
                <button type="button" className="swap-quiet" onClick={closeOffer}>Close</button>
              </p>
            )}
            {invite && (
              <section>
                <header><h2>A friend wants to swap</h2></header>
                <Deal offer={invite} labels={["You'd get", canSwap ? "They want yours" : "They want"]}>
                  <button type="button" className="fb-button" disabled={locked || !canSwap} onClick={() => void confirmTrade(invite.want, invite.give, invite.id)}>
                    {owned.includes(invite.give) ? "You already have this one"
                      : canSwap ? `Swap ${nameOf(invite.want)} for ${byId.get(invite.give)?.name}`
                      : invite.want === bestBud ? `${nameOf(invite.want)} is your favourite and stays with you`
                      : `You need ${byId.get(invite.want)?.name} to accept`}
                  </button>
                  <button type="button" className="swap-quiet" onClick={closeOffer}>No thanks</button>
                </Deal>
              </section>
            )}

            <section>
              <header><h2>{invite ? "Or make your own offer" : "Make an offer"}</h2></header>
              <div className="swap">
                <div className="swap__side">
                  <b>You give</b>
                  <Choose who={give} empty="Choose one of yours" note="Anyone but your favourite" onChoose={() => setChoosing("give")} />
                </div>
                <span>for</span>
                <div className="swap__side">
                  <b>You get</b>
                  <Choose who={want} empty="Choose who you'd love" note="Someone your friend has" onChoose={() => setChoosing("want")} />
                </div>
                <div className="swap__go">
                  <p className="swap-small">
                    Your offer is private: only someone with the link can see it, and the first person to accept gets the swap, so don't post it in public.
                    You can cancel an open offer. Your medals and memories stay with you.
                  </p>
                  <button type="button" className="fb-button" disabled={locked || !give || !want || mat.offers.some((o) => o.mine && o.give === give)} onClick={() => give && want && void confirmTrade(give, want)}>Make the offer</button>
                </div>
              </div>
            </section>

            <section id="open-offers">
              <header>
                <h2>Your open offers</h2>
                <button type="button" className="swap-quiet" disabled={mat.busy} onClick={() => void sendTrade()}>Check for news</button>
              </header>
              {mat.ready && !mine.length && <p className="cards-page__none">None open. Make one above and send the link to a friend.</p>}
              <div className="swap-list">
                {mine.map((o) => (
                  <Deal key={o.id} offer={o} labels={["You give", "You get"]}>
                    <button type="button" className="fb-button" onClick={() => void copyLink(o.id)}>Copy the link</button>
                    <button type="button" className="swap-quiet" disabled={locked} onClick={() => void sendTrade({ action: "cancel", listing: o.id })}>Cancel this offer</button>
                  </Deal>
                ))}
              </div>
            </section>

            {mat.activity.length > 0 && (
              <section className="swap-news">
                <header><h2>Done</h2></header>
                {mat.activity.slice(0, 3).map((a) => <p key={a.id}>{byId.get(a.received)?.name} joined, {byId.get(a.sent)?.name} left. {new Date(a.at).toLocaleDateString(undefined, { day: "numeric", month: "long" })}</p>)}
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
