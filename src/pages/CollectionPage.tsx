/**
 * My Collection (`/collection`).
 *
 * - At the top, the special that is in packs this month.
 * - The binder: your own cards first, or every Finiboo there is, with a gap for each one still to find.
 *   Take a card out to read it, offer it to a friend
 *   (which opens `/trade`), or retire it for Stars toward a pack.
 * - Below it the next pack with a bar of your Stars towards it, then two panels that lead to swapping and to the pantry.
 */
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { arrange, tally, type Slot, type Sort } from "../components/cards/arrange";
import { Binder } from "../components/cards/Binder";
import { fitsWords } from "../components/cards/CardPicker";
import { CardOpen } from "../components/cards/CardOpen";
import { PairVisitor, Visitor } from "../components/cards/Visitor";
import { lastDay } from "../state/visitorWords";
import { JoinTeam } from "../components/cards/JoinTeam";
import { MoreCards } from "../components/cards/MoreCards";
import { PackOpening, PackStage } from "../components/PackOpening";
import { MAX_ENERGY, formatWait, msToNext } from "../game/energy";
import { ordinary, roster, type Fini } from "../game/run/roster";
import { FAVES, SNACKS } from "../game/dojo";
import { useNarrow } from "../hooks/useNarrow";
import { rarityForFini } from "../lib/packRarity";
import {
  BONUS_PACK_SIZE,
  PACK_COST_STARS,
  STARS_BY_RARITY,
  roomFor,
  serverOwnsCards,
  useAccount,
} from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { bondTitle, recordFor, useDojoCareer } from "../state/dojoStore";
import { useEnergy } from "../state/energyStore";
import { displayFiniName } from "../state/finiNamesStore";
import { levelFromXp } from "../state/finiRecords";
import { openStarPack, sendTrade, useTradeMat } from "../state/tradeMat";
import { PAIR_NAMES, pairHere } from "../lib/honeyTrap";
import { everyone, useVisitors } from "../state/visitors";
import "../styles/finiboo.css";
import "./collection.css";

const byId = new Map<number, Fini>(roster.map((f) => [f.tokenId, f]));

export function CollectionPage() {
  const {
    starters,
    bench,
    stars,
    releaseToStars,
  } = useAccount();

  const [openId, setOpenId] = useState<number | null>(null);
  // It always opens on their own cards (ed, 28 December 2026).
  const [mine, setMine] = useState(true);
  const [sort, setSort] = useState<Sort>("family");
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

  const have = useMemo(() => new Set([...(starters ?? []), ...bench]), [starters, bench]);
  const out = useVisitors(), here = out.find((v) => v.here), pair = pairHere(out);
  const all = useMemo(() => everyone(out, (id) => have.has(id)), [out, have]);
  const { pockets, groups } = useMemo(() => {
    const words = find.trim().toLowerCase();
    const has = (f: Fini) => have.has(f.tokenId);
    const cards = all
      .filter((f) => (!mine || has(f)) && (!words || fitsWords(f, words, has(f) ? displayFiniName(f) : "")))
      .map((f): Slot => ({ fini: f, have: has(f), level: has(f) ? levelFromXp(career.xpByToken[f.tokenId] ?? 0) : undefined, mark: f.tokenId === bestBud ? "Favourite" : starters?.includes(f.tokenId) ? "Your three" : undefined }));
    return arrange(cards, sort);
  }, [all, have, career.xpByToken, mine, sort, find, bestBud, starters]);
  const sums = useMemo(() => tally(all, (f) => have.has(f.tokenId), sort), [all, have, sort]);
  // It opens where their favourite lives, or the first card in it, with everyone still missing around them.
  const start = useMemo(() => {
    const favourite = pockets.findIndex((s) => s?.mark === "Favourite");
    return find ? 0 : Math.max(0, favourite < 0 ? pockets.findIndex((s) => s?.have) : favourite);
  }, [pockets, find]);
  const slots = useMemo(() => pockets.filter((s): s is Slot => !!s), [pockets]);

  const openOffers = mat.offers.filter((o) => o.mine && !o.said).length;
  const benchFull = roomFor(accountId ?? null, have.size) < BONUS_PACK_SIZE;
  // Once the server owns this account's cards, a pack opened only on this device would be lost at the next sync.
  const packBlocked = !packServer && serverOwnsCards(accountId ?? null);
  const foundAll = !!starters && ordinary.every((f) => bench.includes(f.tokenId) || starters.includes(f.tokenId));
  const canBuyPack = stars >= PACK_COST_STARS && !benchFull && !packBlocked && !foundAll;

  // /collection#next-pack comes straight to the pack: on the opening screen with enough Stars, otherwise where it says how many to go.
  // Nothing is spent until the pack is torn. If the server takes long to answer, it doesn't pop up later.
  const toPack = useLocation().hash === "#next-pack", asked = useRef(Date.now());
  useEffect(() => {
    if (!toPack) return;
    if (canBuyPack && Date.now() - asked.current < 5000) {
      navigate("/collection", { replace: true });
      setOpening(true);
    } else document.getElementById("next-pack")?.scrollIntoView();
  }, [toPack, canBuyPack, !!here, navigate]); // eslint-disable-line react-hooks/exhaustive-deps

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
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
    return openStarPack();
  }

  // Their first pack is on the front page.
  if (!starters && toPack) return <Navigate to="/" replace />;
  if (!starters)
    return (
      <main className="cards-page cards-page--empty">
        <h1>Nobody here yet</h1>
        <p>Open your first pack and they'll all live here. It's free.{pair ? ` ${PAIR_NAMES} are in packs until ${lastDay(pair[0])}.` : here && ` ${byId.get(here.token)!.name} is in packs until ${lastDay(here)}.`}</p>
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
            setMine(true);
            if (added.length) flash(added.map((id) => byId.get(id)?.name).join(", ") + (added.length > 1 ? " are yours." : " is yours."));
          }}
        />
      </main>
    );

  const aim = narrow ? { x: 0.5, y: 0.8, tall: 0.62 } : { x: 0.74, y: 0.68, tall: 0.5 };
  const treats = Object.values(energy.pantry).reduce((n, v) => n + (v ?? 0), 0);
  const waiting = (mat.linked && mat.linked.status !== "gone") || mat.unread ? 1 : openOffers;
  const swapNews = mat.linked && mat.linked.status !== "gone" ? "A friend sent you a swap." : mat.unread ? "A swap went through." : openOffers ? `${openOffers} open ${openOffers === 1 ? "swap" : "swaps"}.` : "One of yours for one you'd love.";
  const theirs = (ordinary.find((f) => !have.has(f.tokenId)) ?? ordinary[ordinary.length - 1]).tokenId;

  const taken = openId === null ? undefined : slots.find((x) => x.fini.tokenId === openId) ?? { fini: byId.get(openId)!, have: true };
  const yours = slots.filter((x) => x.have);
  function step(by: 1 | -1) {
    const i = yours.findIndex((x) => x.fini.tokenId === openId);
    setOpenId(yours[(i + by + yours.length) % yours.length].fini.tokenId);
  }
  function about(f: Fini) {
    const r = recordFor(career, f.tokenId), snack = SNACKS[FAVES[f.family].item].name.toLowerCase();
    return `${bondTitle(career.bonds[f.tokenId] ?? 0)}. Loves ${snack}. ${ePill(f.tokenId)}. ${r.fought ? `Won ${r.won} of ${r.fought} battles.` : "No battles yet."}`;
  }

  return (
    <main className="cards-page is-binder">
      {mat.error && <p role="alert" className="cards-news">{mat.error}</p>}
      {toast && <p className="cards-news" role="status">{toast}</p>}
      {pair ? <PairVisitor visitor={pair[0]} finis={pair.map((v) => byId.get(v.token)!)} have={have} signed={mat.signed} />
        : here && <Visitor visitor={here} fini={byId.get(here.token)!} have={have.has(here.token)} signed={mat.signed} />}

      <header className="cards-top">
        <div>
          <h1>Your binder</h1>
          <p className="cards-count"><b>{have.size}</b> of {all.length} found</p>
          <i className="cards-found" aria-hidden="true"><i style={{ width: `max(12px, ${(have.size / all.length) * 100}%)` }} /></i>
        </div>
      </header>
      <section aria-label="Cards">
        <div className="cards-filter">
          <div role="group" aria-label="Which cards">
            <button type="button" aria-pressed={mine} onClick={() => setMine(true)}>Mine</button>
            <button type="button" aria-pressed={!mine} onClick={() => setMine(false)}>All</button>
          </div>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Order">
            <option value="family">By family</option>
            <option value="clan">By clan</option>
            <option value="rarity">Rarest first</option>
            <option value="level">Highest level first</option>
            <option value="number">By number</option>
            <option value="generation">By generation</option>
          </select>
          <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Name, family, clan or number" aria-label="Find a card" />
        </div>
        {slots.length ? <Binder key={`${sort}${mine}`} slots={pockets} narrow={narrow} groups={groups} sums={sums} start={start} onOpen={setOpenId} />
          : <p className="binder__none">{mine ? "None of yours match that. Try All." : "Nobody like that in here."}</p>}
      </section>

      {/* The inside of the back cover, where the next pack is kept (ed, 28 December 2026). The pack is the button. */}
      <section id="next-pack" className="pack-band">
        <div className="pack-band__words">
          <h2>{canBuyPack ? "A pack is waiting" : packBlocked ? "Packs are paused" : foundAll ? "You found them all" : benchFull ? "No room left" : `${PACK_COST_STARS - stars} Stars to go`}</h2>
          <p>
            {packBlocked ? "We can't reach your collection right now, so packs wait until your new Finiboos would be safe. Try again in a moment."
              : foundAll ? "Every Finiboo there is lives in your binder. Your Stars are safe."
              : benchFull ? (serverOwnsCards(accountId ?? null) ? "Swap or retire someone to open another pack." : "This device is full. Sign in and there is room for everyone.")
              : canBuyPack ? `Press it to open it. Three Finiboos, any rarity, for ${PACK_COST_STARS} of your ${stars} Stars.`
              : <><Link to="/start">Win battles and cups, or race.</Link> Every pack has three Finiboos in it.</>}
          </p>
        </div>
        {canBuyPack ? (
          <button type="button" className="pack-band__pack" onClick={() => setOpening(true)} aria-label="Open the pack">
            <Suspense fallback={null}><PackStage idle aim={aim} /></Suspense>
          </button>
        ) : (
          <div className="pack-band__pack pack-band__pack--shut" aria-hidden="true"><Suspense fallback={null}><PackStage idle shut aim={aim} /></Suspense></div>
        )}
        {!packBlocked && !foundAll && (
          <div className="star-bar" role="progressbar" aria-label="Stars towards the next pack" aria-valuemin={0} aria-valuemax={PACK_COST_STARS} aria-valuenow={Math.min(stars, PACK_COST_STARS)}>
            <i style={{ width: `${Math.min(1, stars / PACK_COST_STARS) * 100}%` }} />
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2l3 6.300 6.900.9-5 4.800 1.200 6.900L12 17.700l-6.100 3.400 1.200-6.900-5-4.800 6.900-.9z" /></svg>
            <b>{Math.min(stars, PACK_COST_STARS)} / {PACK_COST_STARS}</b>
          </div>
        )}
      </section>

      <MoreCards news={swapNews} waiting={waiting} mine={bestBud ?? starters[0]} theirs={theirs} treats={treats} narrow={narrow} />

      {taken && (
        <CardOpen slot={taken} onStep={yours.length > 1 ? step : undefined} onClose={() => setOpenId(null)}>
          <p>{about(taken.fini)}</p>
          {have.has(taken.fini.tokenId) && <JoinTeam key={taken.fini.tokenId} fini={taken.fini} />}
          <div className="card-open__do">
            {mat.signed && taken.fini.tokenId !== bestBud && <button type="button" className="fb-button is-quiet" onClick={() => offerCard(taken.fini.tokenId)}>Offer to a friend</button>}
            {bench.includes(taken.fini.tokenId) && taken.fini.tokenId !== bestBud && <button type="button" className="fb-button is-quiet" disabled={locked} onClick={() => void handleRelease(taken.fini.tokenId)}>Retire for {STARS_BY_RARITY[rarityForFini(taken.fini).id]} Stars</button>}
          </div>
        </CardOpen>
      )}
    </main>
  );
}
