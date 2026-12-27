/**
 * My Collection (`/collection`).
 *
 * - The binder: every Finiboo there is, with a gap for each one still to find.
 *   Take a card out to read it, put it on the team, offer it to a friend
 *   (which opens `/trade`), or retire it for Stars toward a pack.
 * - Your three: who fights, and in which order.
 */
import { Suspense, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Binder, type Slot } from "../components/cards/Binder";
import { CardOpen } from "../components/cards/CardOpen";
import { FiniCard } from "../components/cards/FiniCard";
import { PackOpening, PackStage } from "../components/PackOpening";
import { MAX_ENERGY, formatWait, msToNext } from "../game/energy";
import { roster, type Fini } from "../game/run/roster";
import { FAVES, SNACKS } from "../game/dojo";
import { useNarrow } from "../hooks/useNarrow";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { rarityForFini } from "../lib/packRarity";
import { ELEMENTS, elementsOf, type Element } from "../world/cards";
import {
  BONUS_PACK_SIZE,
  MAX_BENCH,
  PACK_COST_STARS,
  STARS_BY_RARITY,
  serverOwnsCards,
  useAccount,
} from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { bondTitle, recordFor, useDojoCareer } from "../state/dojoStore";
import { useEnergy } from "../state/energyStore";
import { displayFiniName } from "../state/finiNamesStore";
import { levelFromXp } from "../state/finiRecords";
import { sendTrade, useTradeMat } from "../state/tradeMat";
import "../styles/finiboo.css";
import "./collection.css";

const byId = new Map<number, Fini>(roster.map((f) => [f.tokenId, f]));
const ORDER = Object.keys(ELEMENTS) as Element[];
type Sort = "element" | "number" | "rarity" | "level";

export function CollectionPage() {
  const {
    starters,
    bench,
    stars,
    swapWithBench,

    releaseToStars,
    buyBonusPack,
  } = useAccount();

  const [openId, setOpenId] = useState<number | null>(null);
  const [making, setMaking] = useState(false);
  const [mine, setMine] = useState(false);
  const [sort, setSort] = useState<Sort>("element");
  const [find, setFind] = useState("");
  const narrow = useNarrow(), career = useDojoCareer();
  const { bestBud, load: loadBud } = useBestBud();
  const accountId = useAccount((st) => st.id);
  useEffect(() => loadBud(accountId ?? null), [accountId, loadBud]);
  const energy = useEnergy();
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
  const have = useMemo(() => new Set([...(starters ?? []), ...bench]), [starters, bench]);
  const slots = useMemo<Slot[]>(() => {
    const words = find.trim().toLowerCase(), level = (f: Fini) => (have.has(f.tokenId) ? levelFromXp(career.xpByToken[f.tokenId] ?? 0) : 0);
    const by: Record<Sort, (a: Fini, b: Fini) => number> = {
      element: (a, b) => ORDER.indexOf(elementsOf(a)[0]) - ORDER.indexOf(elementsOf(b)[0]),
      number: () => 0,
      rarity: (a, b) => b.tier - a.tier,
      level: (a, b) => level(b) - level(a),
    };
    return roster
      .filter((f) => (!mine || have.has(f.tokenId)) && (!words || [have.has(f.tokenId) ? displayFiniName(f) : "", String(f.tokenId), CUTE_FAMILY[f.family].name, f.clan, rarityForFini(f).label, ...elementsOf(f)].some((x) => x.toLowerCase().includes(words))))
      .sort((a, b) => by[sort](a, b) || a.tokenId - b.tokenId)
      .map((f) => ({ fini: f, have: have.has(f.tokenId), level: level(f) || undefined, mark: f.tokenId === bestBud ? "Favourite" : starters?.includes(f.tokenId) ? "Your three" : undefined }));
  }, [have, career.xpByToken, mine, sort, find, bestBud, starters]);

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
    if (openId === null) return;
    const a = byId.get(activeId);
    const b = byId.get(openId);
    if (mat.online) {
      if (locked || !(await sendTrade({ action: "swap", giving: activeId, wanted: openId }))) return;
    } else swapWithBench(activeId, openId);
    setMaking(false);
    setOpenId(null);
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
    setOpenId(null);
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

  const treats = Object.values(energy.pantry).reduce((n, v) => n + (v ?? 0), 0);
  const swapNews = mat.linked && mat.linked.status !== "gone" ? "A friend sent you a swap" : mat.unread ? "A swap went through" : openOffers ? `${openOffers} open ${openOffers === 1 ? "swap" : "swaps"}` : "Swap with a friend";

  const taken = openId === null ? undefined : slots.find((x) => x.fini.tokenId === openId) ?? { fini: byId.get(openId)!, have: true };
  const yours = slots.filter((x) => x.have);
  function step(by: 1 | -1) {
    setMaking(false);
    const i = yours.findIndex((x) => x.fini.tokenId === openId);
    setOpenId(yours[(i + by + yours.length) % yours.length].fini.tokenId);
  }
  function about(f: Fini) {
    const r = recordFor(career, f.tokenId), snack = SNACKS[FAVES[f.family].item].name.toLowerCase();
    return `${bondTitle(career.bonds[f.tokenId] ?? 0)}. Loves ${snack}. ${ePill(f.tokenId)}. ${r.fought ? `Won ${r.won} of ${r.fought} battles.` : "No battles yet."}`;
  }

  return (
    <main className="cards-page">
      <div className="cards-page__in">
        <header className="cards-top">
          <div>
            <h1>Your binder</h1>
            <p>{have.size} of {roster.length} found{have.size < roster.length ? `, ${roster.length - have.size} still out there` : ""}.</p>
          </div>
          <div>
            {canBuyPack && <button type="button" className="fb-button" onClick={() => setOpening(true)}>Open a pack</button>}
            <Link to="/trade" className="fb-button cards-quiet">{swapNews}</Link>
          </div>
        </header>
        {mat.error && <p role="alert" className="cards-news">{mat.error}</p>}
        {toast && <p className="cards-news" role="status">{toast}</p>}

        <section aria-label="Binder">
          <div className="cards-filter">
            <div role="group" aria-label="Which cards">
              <button type="button" aria-pressed={!mine} onClick={() => setMine(false)}>All</button>
              <button type="button" aria-pressed={mine} onClick={() => setMine(true)}>Mine</button>
            </div>
            <label>Order
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                <option value="element">Element</option>
                <option value="number">Number</option>
                <option value="rarity">Rarest first</option>
                <option value="level">Highest level first</option>
              </select>
            </label>
            <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Name, clan, element or number" aria-label="Find a card" />
          </div>
          {slots.length ? <Binder key={`${sort}${mine}`} slots={slots} narrow={narrow} tabs={sort === "element"} onOpen={(i) => setOpenId(slots[i].fini.tokenId)} />
            : <p className="cards-page__none">Nobody like that in here.</p>}
        </section>

        <section>
          <header>
            <h2>Your three</h2>
            <p>They fight, in this order.</p>
          </header>
          <div className="cards cards--three">
            {activeTeam.map((f) => (
              <button key={f.tokenId} type="button" className="cards-one" aria-label={displayFiniName(f)} onClick={() => setOpenId(f.tokenId)}>
                <FiniCard fini={f} level={levelFromXp(career.xpByToken[f.tokenId] ?? 0)} tilt />
              </button>
            ))}
          </div>
        </section>
      </div>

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
        <Link to="/pantry" className="cards-pantry"><h2>Pantry</h2><p>{treats} {treats === 1 ? "treat" : "treats"} to feed them, and gear for battles.</p></Link>
      </div>

      {taken && (
        <CardOpen slot={taken} onStep={yours.length > 1 ? step : undefined} onClose={() => { setOpenId(null); setMaking(false); }}>
          {making ? (
            <div className="card-open__do">
              <p>Who makes room for {displayFiniName(taken.fini)}?</p>
              {activeTeam.map((f) => <button key={f.tokenId} type="button" className="fb-button fb-button--light" disabled={locked} onClick={() => void handleSwap(f.tokenId)}>{displayFiniName(f)}</button>)}
              <button type="button" className="fb-button is-quiet" onClick={() => setMaking(false)}>Nobody, leave it</button>
            </div>
          ) : (
            <>
              <p>{about(taken.fini)}</p>
              <div className="card-open__do">
                {!starters.includes(taken.fini.tokenId) && <button type="button" className="fb-button fb-button--light" onClick={() => setMaking(true)}>Put in your three</button>}
                {mat.signed && taken.fini.tokenId !== bestBud && <button type="button" className="fb-button is-quiet" onClick={() => offerCard(taken.fini.tokenId)}>Offer to a friend</button>}
                {bench.includes(taken.fini.tokenId) && taken.fini.tokenId !== bestBud && <button type="button" className="fb-button is-quiet" disabled={locked} onClick={() => void handleRelease(taken.fini.tokenId)}>Retire for {STARS_BY_RARITY[rarityForFini(taken.fini).id]} Stars</button>}
              </div>
            </>
          )}
        </CardOpen>
      )}
    </main>
  );
}
