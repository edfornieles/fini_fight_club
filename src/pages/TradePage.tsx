/**
 * Swap with a friend (`/trade`): 1-for-1 swaps by private link only.
 * Reached from My Collection, or straight from a friend's link (`/trade#offer=<id>`).
 * `/trade?give=<id>` starts an offer with that card already picked.
 */
import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { FiniTile } from "../components/FiniTile";
import { roster, type Fini } from "../game/run/roster";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { displayFiniName } from "../state/finiNamesStore";
import { offerFromHash, offerLink, type Offer } from "../state/tradeLinks";
import { closeOffer, openOffer, sendTrade, useTradeMat } from "../state/tradeMat";
import "./trade.css";

const PortraitCanvas = lazy(() =>
  import("../components/three/RunPortraits").then((m) => ({ default: m.PortraitCanvas })),
);
const byId = new Map<number, Fini>(roster.map((f) => [f.tokenId, f]));

function MatDeal({ offer, owned, labels, match, children }: {
  offer: Offer;
  owned: number[];
  labels: [string, string];
  match?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`mat-deal${offer.mine ? " is-mine" : match ? " is-match" : ""}`}>
      <div className="mat-deal__side">
        <span className="mat-deal__label">{labels[0]}</span>
        <FiniTile fini={byId.get(offer.give)!} owned={owned.includes(offer.give)} />
      </div>
      <span className="mat-deal__swap" aria-hidden="true">⇄</span>
      <div className="mat-deal__side">
        <span className="mat-deal__label">{labels[1]}</span>
        <FiniTile fini={byId.get(offer.want)!} owned={owned.includes(offer.want)} />
      </div>
      <div className="mat-deal__action">{children}</div>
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
      flash("Link copied! Send it to a friend you know.");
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
      flash(listing ? "Swap complete!" : "Offer ready! Copy its link and send it to a friend.");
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
      <main className="loft-page">
        <div className="loft-inner" style={{ textAlign: "center", paddingTop: 96 }}>
          <h1>Swap with a friend</h1>
          <p className="loft-lead">
            {mat.linked
              ? "A friend sent you a swap! Open your starter pack and sign in first. The offer will be waiting here."
              : "Open your starter pack first, so you have Finis to swap."}
          </p>
          <Link to="/start" className="loft-btn is-vermilion">
            Go to starter pack →
          </Link>
        </div>
      </main>
    );

  // During the handshake nothing else is on the page, so no other card's 3D portrait shows through it.
  if (shake)
    return (
      <main className="loft-page is-pack-open">
        <Suspense fallback={null}>
          <PortraitCanvas />
        </Suspense>
                <div className={`mat-shake${shake.swap ? " is-swap" : " is-post"}`} role="status" onClick={() => setShake(null)}>
                  <div className="mat-shake__card is-give">
                    <div className="mat-shake__face"><FiniTile fini={byId.get(shake.give)!} owned /></div>
                    <div className="mat-shake__back">★ fini</div>
                  </div>
                  {shake.swap && (
                    <div className="mat-shake__card is-want">
                      <div className="mat-shake__face"><FiniTile fini={byId.get(shake.want)!} owned /></div>
                    </div>
                  )}
                  <b className="mat-shake__title">{shake.swap ? `${byId.get(shake.want)?.name} is yours!` : "Offer ready to send!"}</b>
                </div>
      </main>
    );

  return (
    <main className="loft-page">
      <Suspense fallback={null}>
        <PortraitCanvas />
      </Suspense>
      <div className="loft-inner">
        <header className="loft-head">
          <div>
            <Link to="/collection" className="loft-back">
              ← My Collection
            </Link>
            <h1>Swap with a friend</h1>
            <p className="loft-lead">
              Offer one of your cards for one you'd love, then send a friend the private link.
            </p>
          </div>
          {mat.signed && (
            <button className="loft-btn" disabled={mat.busy} onClick={() => void sendTrade()}>
              Refresh ↻
            </button>
          )}
        </header>

        {mat.error && (
          <p role="alert" className="mat-news">
            {mat.error}
          </p>
        )}
        {mat.signed && mat.activity.length > 0 && (
          <div className="mat-news" role="status">
            <b>Trade activity</b>
            {mat.activity.slice(0, 3).map((a) => (
              <span key={a.id}>
                {byId.get(a.received)?.name} joined for {byId.get(a.sent)?.name} ·{" "}
                {new Date(a.at).toLocaleString()}
              </span>
            ))}
          </div>
        )}
        {toast && (
          <div className="loft-toast" role="status">
            {toast}
          </div>
        )}

        <section className="loft-section">
          {!mat.signed ? (
            <p className="loft-lead">
              {mat.linked ? "A friend sent you a swap! Sign in and it will be waiting here." : "Swaps need a saved account."}{" "}
              <Link to="/start?login=1">Sign in to trade →</Link>
            </p>
          ) : (
            <>
              {mat.linked && !invite && (
                <div className="mat-news" role="status">
                  <span>
                    {mat.linked.status === "gone"
                      ? "That swap has finished. Your friend cancelled it, or it was already taken."
                      : "Finding your friend's offer…"}
                  </span>
                  <button className="loft-mini" onClick={closeOffer}>Close</button>
                </div>
              )}
              {invite && (
                <div className="mat-deals mat-invite">
                  <h2 className="mat-mine">A friend sent you this swap</h2>
                  <MatDeal
                    offer={invite}
                    owned={owned}
                    match={canSwap}
                    labels={["You'd get", canSwap ? "They want yours" : "They want"]}
                  >
                    <button
                      className="loft-mini is-trade"
                      disabled={locked || !canSwap}
                      onClick={() => void confirmTrade(invite.want, invite.give, invite.id)}
                    >
                      {owned.includes(invite.give)
                        ? "You already have this one"
                        : canSwap
                          ? `Swap your ${byId.get(invite.want)?.name} for ${byId.get(invite.give)?.name} →`
                          : invite.want === bestBud
                            ? `${byId.get(invite.want)?.name} is your best bud and stays with you`
                            : `You need ${byId.get(invite.want)?.name} to accept`}
                    </button>
                    <button className="loft-mini" onClick={closeOffer}>No thanks</button>
                  </MatDeal>
                </div>
              )}
              <h2 className="mat-mine">{invite ? "Or make your own offer" : "Make an offer"}</h2>
              <div className={`mat-table${give && want ? " is-ready" : ""}`}>
                <div className="mat-table__top">
                  <div className="mat-table__slot is-give">
                    <span className="mat-table__label">You throw down</span>
                    {give ? (
                      <div key={give} className="mat-table__card is-left"><FiniTile fini={byId.get(give)!} owned /></div>
                    ) : (
                      <button type="button" className="mat-table__ghost" onClick={() => document.getElementById("mat-give")?.focus()}>
                        <b>🃏</b>Pick one of your cards
                      </button>
                    )}
                  </div>
                  <div className="mat-table__middle" aria-hidden="true">
                    {give && want ? <span className="mat-table__stamp">Deal?</span> : <span className="mat-table__swap">⇄</span>}
                  </div>
                  <div className="mat-table__slot is-want">
                    <span className="mat-table__label">You ask for</span>
                    {want ? (
                      <div key={want} className="mat-table__card is-right"><FiniTile fini={byId.get(want)!} /></div>
                    ) : (
                      <button type="button" className="mat-table__ghost" onClick={() => document.getElementById("mat-want")?.focus()}>
                        <b>❓</b>Choose a Fini you'd love
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <div className="mat-compose">
                <label>
                  Offer
                  <select id="mat-give" value={give ?? ""} onChange={(e) => setPickedGive(Number(e.target.value) || null)}>
                    <option value="">Choose yours</option>
                    {offerable.map((f) => (
                      <option key={f.tokenId} value={f.tokenId}>
                        {displayFiniName(f)} #{f.tokenId}
                      </option>
                    ))}
                  </select>
                </label>
                <span>⇄</span>
                <label>
                  Ask for
                  <select id="mat-want" value={want ?? ""} onChange={(e) => setWant(Number(e.target.value) || null)}>
                    <option value="">Choose a friend</option>
                    {roster
                      .filter((f) => !owned.includes(f.tokenId))
                      .map((f) => (
                        <option key={f.tokenId} value={f.tokenId}>
                          {f.name} · {CUTE_FAMILY[f.family].name} #{f.tokenId}
                        </option>
                      ))}
                  </select>
                </label>
                <button
                  className="loft-btn is-vermilion"
                  disabled={locked || !give || !want || mat.offers.some((o) => o.mine && o.give === give)}
                  onClick={() => give && want && void confirmTrade(give, want)}
                >
                  Make offer
                </button>
              </div>
              <p className="loft-lead">
                Your offer is private. You get a link to send to a friend you know, and only someone with that link
                can see the offer. The first person to accept it gets the swap, so don't post it in public. You can
                cancel an open offer. Your medals and memories stay with you.
              </p>
              {give && (
                <p className="mat-picked">Offering <b>{displayFiniName(byId.get(give)!)}</b>. Now choose who you'd like in return.</p>
              )}
              <h2 className="mat-mine" id="open-offers">Your open offers</h2>
              {mat.ready && !mine.length && <p>No open offers. Make one above and send the link to a friend.</p>}
              <div className="mat-deals">
                {mine.map((o) => (
                  <MatDeal key={o.id} offer={o} owned={owned} labels={["You're offering", "You want"]}>
                    <button className="loft-mini is-trade" onClick={() => void copyLink(o.id)}>
                      Copy link for a friend
                    </button>
                    <button
                      className="loft-mini"
                      disabled={locked}
                      onClick={() => void sendTrade({ action: "cancel", listing: o.id })}
                    >
                      Cancel this offer
                    </button>
                  </MatDeal>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
