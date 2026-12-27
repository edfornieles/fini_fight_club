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
import { PackOpening } from "../components/PackOpening";
import { MAX_ENERGY, formatWait, msToNext } from "../game/energy";
import { roster, type Fini } from "../game/run/roster";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { rarityForFini } from "../lib/packRarity";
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
import "./trade.css";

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
  const [rareFilter, setRareFilter] = useState<string>("all");
  const ePill = (id: number) => {
    const e = energy.energyOf(id);
    return e === 0 ? `💤 wakes in ${formatWait(msToNext(energy.energy[id], Date.now()))}` : `⚡ ${e}/${MAX_ENERGY}`;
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
    if (a && b) flash(`Swapped ${displayFiniName(b)} onto the dojo mat for ${displayFiniName(a)}!`);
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
    flash(displayFiniName(f) + " retired peacefully.");
  }

  // Dev only: /collection?packdemo plays the opening with your team's cards and spends nothing.
  const packDemo = import.meta.env.DEV && new URLSearchParams(location.search).has("packdemo");
  useEffect(() => { if (packDemo) setOpening(true); }, [packDemo]);
  async function openPack(): Promise<number[]> {
    if (packDemo) return (starters ?? []).slice(0, BONUS_PACK_SIZE);
    const added = packServer ? (await sendTrade({ action: "pack" }))?.cards.slice(-BONUS_PACK_SIZE) : buyBonusPack();
    return added ?? [];
  }
  function handlePack() {
    setOpening(true);
  }

  if (!starters) {
    return (
      <main className="loft-page">
        <div className="loft-inner loft-start">
          <h1>My Collection</h1>
          <p className="loft-lead">Open your starter pack first so your three Finiboos have a home.</p>
          <Link to="/start" className="loft-btn is-vermilion">
            Go to starter pack →
          </Link>
        </div>
      </main>
    );
  }

  // While a pack opens, only the pack screen is on the page, so no other card's 3D portrait shows through it.
  if (opening)
    return (
      <main className="loft-page is-pack-open">
        <Suspense fallback={null}>
          <PortraitCanvas />
        </Suspense>
        <PackOpening
          open={openPack}
          label={`${BONUS_PACK_SIZE} new Finiboos`}
          renderCard={(id) => <FiniTile fini={byId.get(id)!} owned dance />}
          onClose={(added) => {
            setOpening(false);
            if (added.length) flash("Welcome " + added.map((id) => byId.get(id)?.name).join(", ") + "!");
          }}
        />
      </main>
    );

  return (
    <main className="loft-page">
      <Suspense fallback={null}>
        <PortraitCanvas />
      </Suspense>

      <section className="pack-shop">
        <div className="pack-shop__rays" aria-hidden="true" />
        <button
          type="button"
          className={`booster-pack pack-shop__pack${canBuyPack ? "" : " is-locked"}`}
          disabled={!canBuyPack}
          onClick={handlePack}
          aria-label={canBuyPack ? "Rip open a 3-Finiboo pack" : `Pack locked: needs ${PACK_COST_STARS} stars`}
        >
          <div className="booster-pack__top">TEAR HERE ✂</div>
          <div className="booster-pack__body">
            <span className="booster-pack__tag">SERIES 1</span>
            <div className="booster-pack__emblem" aria-hidden="true">{canBuyPack ? "✨" : "🔒"}</div>
            <img className="booster-pack__logo" src="/finiboo-logo.svg" alt="Finiboo" />
            <div className="booster-pack__stars">{BONUS_PACK_SIZE} random Finiboos</div>
          </div>
        </button>
        <div className="pack-shop__text">
          <span className="pack-shop__tag">Pack shop</span>
          <h2>{canBuyPack ? "A pack is ready to rip!" : benchFull ? "Your binder is full" : packBlocked ? "Packs are napping" : "Save up for a pack"}</h2>
          <p>
            {packBlocked
              ? "We can't reach the card keeper right now, so packs are paused to keep your new Finiboos safe. Try again in a moment."
              : benchFull
              ? "Make room in your binder (trade or retire a card) to open another pack."
              : `Three random Finiboos inside, of any rarity. Earn ⭐ by battling, winning cups and getting great grades.`}
          </p>
          <div className="loft-pack-bar" aria-label="Progress toward next pack">
            <div className="loft-pack-bar__meta">
              <span>⭐ {Math.min(stars, PACK_COST_STARS)} / {PACK_COST_STARS}</span>
              <span>{canBuyPack ? "Ready!" : `${Math.max(0, PACK_COST_STARS - stars)} to go`}</span>
            </div>
            <div className="loft-pack-bar__track">
              <i style={{ width: `${Math.min(100, Math.round((stars / PACK_COST_STARS) * 100))}%` }} />
            </div>
          </div>
          {canBuyPack ? (
            <button type="button" className="loft-btn is-vermilion pack-shop__cta" onClick={handlePack}>
              Rip it open · ⭐ {PACK_COST_STARS}
            </button>
          ) : (
            <Link to="/run" className="loft-btn pack-shop__cta">Go win some stars →</Link>
          )}
        </div>
      </section>

      <div className="loft-inner">
        <header className="loft-head">
          <div>
            <Link to="/start" className="loft-back">
              ← My Guys
            </Link>
            <h1>My Collection</h1>
            <p className="loft-lead">
              Every Finiboo you own lives here. Pick your team of three, keep up to {MAX_BENCH} more in your binder,
              open packs with the stars you earn in battles, and swap cards with friends.
            </p>
          </div>
          <div className="loft-wallet">
            <div className="loft-pill">
              <span>Stars</span>
              <strong>⭐ {stars}</strong>
            </div>
            <div className="loft-pill">
              <span>Binder</span>
              <strong>
                {bench.length} / {MAX_BENCH}
              </strong>
            </div>
          </div>
        </header>

        {mat.error && (
          <p role="alert" className="mat-news">
            {mat.error}
          </p>
        )}
        {toast && (
          <div className="loft-toast" role="status">
            {toast}
          </div>
        )}

        <Link to="/trade" className="pantry-link">
          <span aria-hidden="true">🤝</span>
          <div>
            <b>Swap with a friend →</b>
            <small>
              {mat.linked && mat.linked.status !== "gone"
                ? "A friend sent you a swap! Take a look."
                : mat.unread
                  ? "A swap went through! See who joined."
                  : openOffers
                    ? `You have ${openOffers} open ${openOffers === 1 ? "offer" : "offers"}.`
                    : "Offer one of your cards for one you'd love."}
            </small>
          </div>
        </Link>

        {/* ── Active Trio ── */}
        <section className="loft-section">
          <div className="loft-section__head">
            <h2>Your team</h2>
            <span>
              {pickedBench != null
                ? "Tap a seat below to swap them with your binder pick"
                : "Choose “Put on team” in your binder to change who battles"}
            </span>
          </div>
          <div className="loft-grid is-3">
            {activeTeam.map((f, i) => (
              <FiniTile
                key={f.tokenId}
                fini={f}
                owned
                bud={f.tokenId === bestBud}
                badge={
                  (f.tokenId === bestBud ? "Favourite · " : pickedBench != null ? "Swap here · " : `Seat ${i + 1} · `) +
                  ePill(f.tokenId)
                }
                onClick={pickedBench != null ? () => handleSwap(f.tokenId) : undefined}
                actions={
                  mat.signed && f.tokenId !== bestBud ? (
                    <button type="button" className="loft-mini is-trade" onClick={() => offerCard(f.tokenId)}>
                      Offer to trade
                    </button>
                  ) : undefined
                }
              />
            ))}
          </div>
        </section>

        {/* ── Tea Loft Bench + Bonus Pack CTA ── */}
        <section className="loft-section">
          <div className="loft-section__head">
            <h2>
              Card binder ({bench.length}/{MAX_BENCH})
            </h2>
          </div>

          {benchTeam.length > 0 && (
            <div className="binder-filters" role="group" aria-label="Filter your cards">
              {["all", ...new Set(benchTeam.map((f) => f.family))].map((k) => (
                <button key={k} className={famFilter === k ? "is-on" : ""} onClick={() => setFamFilter(k)}>
                  {k === "all" ? "All families" : CUTE_FAMILY[k as Fini["family"]].name}
                </button>
              ))}
              <span />
              {["all", ...new Set(benchTeam.map((f) => rarityForFini(f).id))].map((k) => (
                <button key={k} className={rareFilter === k ? "is-on" : ""} onClick={() => setRareFilter(k)}>
                  {k === "all" ? "Any rarity" : k[0].toUpperCase() + k.slice(1)}
                </button>
              ))}
            </div>
          )}
          {benchTeam.length === 0 ? (
            <div className="loft-empty">
              <span aria-hidden="true">🫖</span>
              <div>
                <strong>Your binder is empty</strong>
                <p>
                  Save up to ⭐ {PACK_COST_STARS} Stars to open a pack of {BONUS_PACK_SIZE} new Finiboos.
                  New cards land here, and you can put them on your team anytime.
                </p>
              </div>
            </div>
          ) : (
            <div className="loft-grid is-3">
              {benchTeam
                .filter((f) => (famFilter === "all" || f.family === famFilter) && (rareFilter === "all" || rarityForFini(f).id === rareFilter))
                .map((f) => {
                const value = STARS_BY_RARITY[rarityForFini(f).id];
                return (
                  <FiniTile
                    key={f.tokenId}
                    fini={f}
                    owned
                    bud={f.tokenId === bestBud}
                    selected={pickedBench === f.tokenId}
                    badge={(f.tokenId === bestBud ? "Favourite · " : "In binder · ") + ePill(f.tokenId)}
                    onClick={() => {
                      setPickedBench(pickedBench === f.tokenId ? null : f.tokenId);
                    }}
                    actions={
                      <>
                        <button
                          type="button"
                          className="loft-mini is-swap"
                          onClick={() => setPickedBench(pickedBench === f.tokenId ? null : f.tokenId)}
                        >
                          {pickedBench === f.tokenId ? "Pick seat ↑" : "Put on team"}
                        </button>
                        {mat.signed && f.tokenId !== bestBud && (
                          <button type="button" className="loft-mini is-trade" onClick={() => offerCard(f.tokenId)}>
                            Offer to trade
                          </button>
                        )}
                        {f.tokenId !== bestBud && (
                          <button
                            type="button"
                            className="loft-mini"
                            disabled={locked}
                            onClick={() => handleRelease(f.tokenId)}
                            title={`Retire for ${value} stars`}
                          >
                            +{value} ⭐
                          </button>
                        )}
                      </>
                    }
                  />
                );
              })}
            </div>
          )}
        </section>

        <Link to="/pantry" className="pantry-link">
          <span aria-hidden="true">🍓🍪🍰🧺⛑️</span>
          <div>
            <b>Visit the Pantry →</b>
            <small>Treats to refill ⚡ and battle gear for your team. You have {Object.values(energy.pantry).reduce((n, v) => n + (v ?? 0), 0)} treats.</small>
          </div>
        </Link>

      </div>
    </main>
  );
}
