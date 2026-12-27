/**
 * Swap with a friend (`/trade`): 1-for-1 swaps by private link only.
 * Reached from My Collection, or straight from a friend's link (`/trade#offer=<id>`).
 * `/trade?give=<id>` starts an offer with that card already picked.
 */
import { Fragment, lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { FiniTile } from "../components/FiniTile";
import { roster, type Fini } from "../game/run/roster";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { displayFiniName } from "../state/finiNamesStore";
import { offerFromHash, offerLink, type Offer } from "../state/tradeLinks";
import { closeOffer, openOffer, sendTrade, useTradeMat } from "../state/tradeMat";
import { SignInDialog } from "../components/SignInDialog";
import "../styles/finiboo.css";
import "./collection.css";

const PortraitCanvas = lazy(() =>
  import("../components/three/RunPortraits").then((m) => ({ default: m.PortraitCanvas })),
);
const byId = new Map<number, Fini>(roster.map((f) => [f.tokenId, f]));

function Deal({ offer, owned, labels, children }: { offer: Offer; owned: number[]; labels: [string, string]; children: ReactNode }) {
  return (
    <div className="swap">
      {[offer.give, offer.want].map((id, i) => (
        <Fragment key={id}>
          {i === 1 && <span>for</span>}
          <div className="swap__side"><b>{labels[i]}</b><FiniTile fini={byId.get(id)!} owned={owned.includes(id)} /></div>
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
      // The animation fades itself out, so with reduced motion it would only be a blank page.
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return showLink();
      setShake({ give: giving, want: wanted, swap: !!listing });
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

  // While a swap goes through nothing else is on the page, so no other card's 3D portrait shows through it.
  if (shake)
    return (
      <main className="cards-page">
        <Suspense fallback={null}><PortraitCanvas /></Suspense>
        <div className={`swap-done${shake.swap ? " is-swap" : ""}`} role="status" onClick={() => setShake(null)}>
          <h2>{shake.swap ? `${byId.get(shake.want)?.name} is yours` : "Ready to send"}</h2>
          <div>{(shake.swap ? [shake.want, shake.give] : [shake.give]).map((id) => <FiniTile key={id} fini={byId.get(id)!} details={false} dance />)}</div>
        </div>
      </main>
    );

  const nameOf = (id: number) => { const f = byId.get(id); return f ? displayFiniName(f) : ""; };
  return (
    <main className="cards-page">
      <Suspense fallback={null}><PortraitCanvas /></Suspense>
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
                <Deal offer={invite} owned={owned} labels={["You'd get", canSwap ? "They want yours" : "They want"]}>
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
                  <label>You give
                    <select value={give ?? ""} onChange={(e) => setPickedGive(Number(e.target.value) || null)}>
                      <option value="">Choose one of yours</option>
                      {offerable.map((f) => <option key={f.tokenId} value={f.tokenId}>{displayFiniName(f)} #{f.tokenId}</option>)}
                    </select>
                  </label>
                  {give ? <FiniTile key={give} fini={byId.get(give)!} owned /> : <div className="swap__empty">Anyone but your favourite</div>}
                </div>
                <span>for</span>
                <div className="swap__side">
                  <label>You get
                    <select value={want ?? ""} onChange={(e) => setWant(Number(e.target.value) || null)}>
                      <option value="">Choose who you'd love</option>
                      {roster.filter((f) => !owned.includes(f.tokenId)).map((f) => <option key={f.tokenId} value={f.tokenId}>{f.name}, {CUTE_FAMILY[f.family].name} #{f.tokenId}</option>)}
                    </select>
                  </label>
                  {want ? <FiniTile key={want} fini={byId.get(want)!} /> : <div className="swap__empty">Someone your friend has</div>}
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
                  <Deal key={o.id} offer={o} owned={owned} labels={["You give", "You get"]}>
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
