/**
 * My Collection (`/collection`).
 *
 * - Your team (3): stand on the tatami mat in My Guys and fight in the Dojo.
 * - Card binder: spare Finiboos; put them on the team, offer them to a friend
 *   (which opens `/trade`), or retire extras for Stars toward a pack.
 */
import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiniTile } from "../components/FiniTile";
import { PackOpening, PackStage } from "../components/PackOpening";
import { MAX_ENERGY, formatWait, msToNext } from "../game/energy";
import { roster, type Fini } from "../game/run/roster";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { RARITY_META, rarityForFini, type RarityId } from "../lib/packRarity";
import {
  BONUS_PACK_SIZE,
  MAX_BENCH,
  PACK_COST_STARS,
  STARS_BY_RARITY,
  serverOwnsCards,
  useAccount,
} from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { useEnergy } from "../state/energyStore";
import { displayFiniName } from "../state/finiNamesStore";
import { sendTrade, useTradeMat } from "../state/tradeMat";
import "../styles/finiboo.css";
import "./collection.css";

const PortraitCanvas = lazy(() =>
  import("../components/three/RunPortraits").then((m) => ({ default: m.PortraitCanvas })),
);
const byId = new Map<number, Fini>(roster.map((f) => [f.tokenId, f]));

export function CollectionPage() {
  const {
    starters,
    bench,
    stars,
    swapWithBench,

    releaseToStars,
    buyBonusPack,
  } = useAccount();

  const [pickedBench, setPickedBench] = useState<number | null>(null);
  const { bestBud, load: loadBud } = useBestBud();
  const accountId = useAccount((st) => st.id);
  useEffect(() => loadBud(accountId ?? null), [accountId, loadBud]);
  const energy = useEnergy();
  const [famFilter, setFamFilter] = useState<string>("all");
  const [rareFilter, setRareFilter] = useState<RarityId | "all">("all");
  const ePill = (id: number) => {
    const e = energy.energyOf(id);
    return e === 0 ? `Asleep, up in ${formatWait(msToNext(energy.energy[id], Date.now()))}` : `Energy ${e} of ${MAX_ENERGY}`;
  };
  const navigate = useNavigate();
  const offerCard = (id: number) => navigate(`/trade?give=${id}`);
  const mat = useTradeMat();
  const locked = mat.online && (mat.busy || !mat.ready);
  // Packs open on this device when the online service isn't reachable.
  const packServer = mat.online && mat.ready;
  const [opening, setOpening] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const activeTeam = (starters ?? []).map((id) => byId.get(id)).filter((f): f is Fini => !!f);
  const benchTeam = bench.map((id) => byId.get(id)).filter((f): f is Fini => !!f);

  const openOffers = mat.offers.filter((o) => o.mine).length;
  const benchFull = MAX_BENCH - bench.length < BONUS_PACK_SIZE;
  // Once the server owns this account's cards, a pack opened only on this device would be lost at the next sync.
  const packBlocked = !packServer && serverOwnsCards(accountId ?? null);
  const picking = pickedBench !== null;
  const canBuyPack = stars >= PACK_COST_STARS && !benchFull && !packBlocked && !(packServer && mat.busy);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }

  async function handleSwap(activeId: number) {
    if (pickedBench == null) return;
    const a = byId.get(activeId);
    const b = byId.get(pickedBench);
    if (mat.online) {
      if (locked || !(await sendTrade({ action: "swap", giving: activeId, wanted: pickedBench }))) return;
    } else swapWithBench(activeId, pickedBench);
    setPickedBench(null);
    if (a && b) flash(`${displayFiniName(b)} is in, ${displayFiniName(a)} takes a break.`);
  }

  async function handleRelease(benchId: number) {
    const f = byId.get(benchId)!;
    if (benchId === bestBud) {
      flash(displayFiniName(f) + " is your favourite, so they stay with you.");
      return;
    }
    if (
      !window.confirm(
        "Retire " +
          displayFiniName(f) +
          " for " +
          STARS_BY_RARITY[rarityForFini(f).id] +
          " Stars? This removes them from your collection.",
      )
    )
      return;
    if (mat.online) {
      if (!(await sendTrade({ action: "retire", giving: benchId }))) return;
    } else if (!releaseToStars(benchId)) return;
    setPickedBench(null);
    flash(displayFiniName(f) + " retired. They seem pleased about it.");
  }

  // Dev only: /collection?packdemo plays the opening with your team's cards and spends nothing.
  const packDemo = import.meta.env.DEV && new URLSearchParams(location.search).has("packdemo");
  useEffect(() => { if (packDemo) setOpening(true); }, [packDemo]);
  async function openPack(): Promise<number[]> {
    if (packDemo) return (starters ?? []).slice(0, BONUS_PACK_SIZE);
    const added = packServer ? (await sendTrade({ action: "pack" }))?.cards.slice(-BONUS_PACK_SIZE) : buyBonusPack();
    return added ?? [];
  }

  if (!starters)
    return (
      <main className="cards-page cards-page--empty">
        <h1>Nobody here yet</h1>
        <p>Open your first pack and they'll all live here. It's free.</p>
        <Link to="/" className="fb-button">Open a pack</Link>
      </main>
    );

  // While a pack opens, only the pack screen is on the page, so no other card's 3D portrait shows through it.
  if (opening)
    return (
      <main className="cards-page">
        <PackOpening
          open={openPack}
          onClose={(added) => {
            setOpening(false);
            if (added.length) flash(added.map((id) => byId.get(id)?.name).join(", ") + (added.length > 1 ? " are yours." : " is yours."));
          }}
        />
      </main>
    );

  const families = [...new Set(benchTeam.map((f) => f.family))], rarities = [...new Set(benchTeam.map((f) => rarityForFini(f).id))];
  const shown = benchTeam.filter((f) => (famFilter === "all" || f.family === famFilter) && (rareFilter === "all" || rarityForFini(f).id === rareFilter));
  const treats = Object.values(energy.pantry).reduce((n, v) => n + (v ?? 0), 0);
  const swapNews = mat.linked && mat.linked.status !== "gone" ? "A friend sent you a swap" : mat.unread ? "A swap went through" : openOffers ? `${openOffers} open ${openOffers === 1 ? "swap" : "swaps"}` : "Swap with a friend";

  return (
    <main className="cards-page">
      <Suspense fallback={null}><PortraitCanvas /></Suspense>

      <section className="pack-band">
        <div className="pack-band__words">
          <h1>{canBuyPack ? "A pack is waiting" : packBlocked ? "Packs are paused" : benchFull ? "No room left" : `${PACK_COST_STARS - stars} Stars to the next pack`}</h1>
          <p>
            {packBlocked ? "We can't reach your collection right now, so packs wait until your new Finiboos would be safe. Try again in a moment."
              : benchFull ? "Swap or retire someone to open another pack."
              : canBuyPack ? `Three Finiboos, any rarity. ${PACK_COST_STARS} of your ${stars} Stars.`
              : "Win battles and cups, or race. Every pack has three Finiboos in it."}
          </p>
          {canBuyPack ? <button type="button" className="fb-button fb-button--light" onClick={() => setOpening(true)}>Open it</button>
            : !packBlocked && !benchFull && <Link to="/play" className="fb-button fb-button--light">Win some Stars</Link>}
        </div>
        {canBuyPack ? (
          <button type="button" className="pack-band__pack" onClick={() => setOpening(true)} aria-label="Open a pack" tabIndex={-1}>
            <Suspense fallback={null}><PackStage idle /></Suspense>
          </button>
        ) : (
          <div className="pack-band__pack pack-band__pack--shut" aria-hidden="true"><Suspense fallback={null}><PackStage idle shut /></Suspense></div>
        )}
      </section>

      <div className="cards-page__in">
        {mat.error && <p role="alert" className="cards-news">{mat.error}</p>}
        {toast && <p className="cards-news" role="status">{toast}</p>}

        <section>
          <header>
            <h2>Your three</h2>
            <p>{picking ? `Who makes room for ${displayFiniName(byId.get(pickedBench!)!)}?` : "They fight, in this order."}</p>
          </header>
          <div className="cards cards--three">
            {activeTeam.map((f) => (
              <FiniTile key={f.tokenId} fini={f} owned bud={f.tokenId === bestBud} note={ePill(f.tokenId)}
                onPick={picking ? { label: `Swap out ${displayFiniName(f)}`, go: () => void handleSwap(f.tokenId) } : undefined}
                actions={picking ? <button type="button" onClick={() => void handleSwap(f.tokenId)}>Swap out {displayFiniName(f)}</button>
                  : mat.signed && f.tokenId !== bestBud ? <button type="button" onClick={() => offerCard(f.tokenId)}>Offer to a friend</button> : undefined} />
            ))}
          </div>
        </section>

        <section>
          <header>
            <h2>Everyone else</h2>
            <div className="cards-page__swap"><p>{bench.length} of {MAX_BENCH}</p><Link to="/trade" className="fb-button">{swapNews}</Link></div>
          </header>
          {benchTeam.length > 1 && (
            <div className="cards-filter">
              <label>Family
                <select value={famFilter} onChange={(e) => setFamFilter(e.target.value)}>
                  <option value="all">All</option>
                  {families.map((k) => <option key={k} value={k}>{CUTE_FAMILY[k].name}</option>)}
                </select>
              </label>
              <label>Rarity
                <select value={rareFilter} onChange={(e) => setRareFilter(e.target.value as RarityId | "all")}>
                  <option value="all">All</option>
                  {rarities.map((k) => <option key={k} value={k}>{RARITY_META[k].label}</option>)}
                </select>
              </label>
            </div>
          )}
          {!benchTeam.length ? <p className="cards-page__none">Nobody yet. New Finiboos from packs land here, and you can move them into your three any time.</p>
            : !shown.length ? <p className="cards-page__none">No one matches both.</p> : (
            <div className="cards">
              {shown.map((f) => {
                const name = displayFiniName(f), on = pickedBench === f.tokenId, choose = () => setPickedBench(on ? null : f.tokenId);
                return (
                  <FiniTile key={f.tokenId} fini={f} owned bud={f.tokenId === bestBud} selected={on} note={ePill(f.tokenId)}
                    onPick={{ label: on ? `Leave ${name} here` : `Put ${name} in your three`, go: choose }}
                    actions={
                      <>
                        <button type="button" onClick={choose}>{on ? "Cancel" : "Put in your three"}</button>
                        {mat.signed && f.tokenId !== bestBud && <button type="button" onClick={() => offerCard(f.tokenId)}>Offer to a friend</button>}
                        {f.tokenId !== bestBud && <button type="button" disabled={locked} onClick={() => void handleRelease(f.tokenId)}>Retire for {STARS_BY_RARITY[rarityForFini(f).id]} Stars</button>}
                      </>
                    } />
                );
              })}
            </div>
          )}
        </section>

        <Link to="/pantry" className="cards-pantry"><h2>Pantry</h2><p>{treats} {treats === 1 ? "treat" : "treats"} to feed them, and gear for battles.</p></Link>
      </div>
    </main>
  );
}
