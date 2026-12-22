import { VeteranStamp } from "../components/VeteranStamp";
import { levelFromXp } from "../state/finiRecords";
/**
 * Tea Loft & Dojo Trade Mat (`/trade`).
 *
 * - Active Trio (3): stand on the tatami mat in My Guys and fight in the Dojo.
 * - Tea Loft (up to 6): spare Finis relaxing upstairs; 1 tap swaps them onto
 *   the active mat, or retire extras for Dojo Stars toward a bonus pack.
 * - Trade Mat: live 1-for-1 player swaps.
 */
import { lazy, Suspense, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { useEffect } from "react";
import { useBestBud } from "../state/bestBud";
import { PackOpening } from "../components/PackOpening";
import { useEnergy } from "../state/energyStore";
import { MAX_ENERGY, formatWait, msToNext } from "../game/energy";
import { roster, type Fini } from "../game/run/roster";
import { useTradeMat, sendTrade } from "../state/tradeMat";
import { ROLE_META } from "../game/familyRoles";
import { FAVES, MOVES, SNACKS } from "../game/dojo";
import { BEATS, FAMILIES, whyStrong } from "../game/dojo/matchups";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { rarityForFini, RARITY_PERKS } from "../lib/packRarity";
import { displayFiniName } from "../state/finiNamesStore";
import { bondTitle, useDojoCareer } from "../state/dojoStore";
import {
  BONUS_PACK_SIZE,
  MAX_BENCH,
  PACK_COST_STARS,
  STARS_BY_RARITY,
  useAccount,
  serverOwnsCards,
} from "../state/accountStore";
import "./trade.css";

const PortraitCanvas = lazy(() =>
  import("../components/three/RunPortraits").then((m) => ({ default: m.PortraitCanvas })),
);
const Portrait = lazy(() => import("../components/three/RunPortraits").then((m) => ({ default: m.Portrait })));

const byId = new Map<number, Fini>(roster.map((f) => [f.tokenId, f]));
const DEFAULT_MOVE_FOR_ROLE = {
  tank: "shell_up",
  striker: "first_bounce",
  healer: "tea_time",
} as const;

const BASE_STATS = {
  tank: { atk: 3, hp: 8 },
  striker: { atk: 4, hp: 6 },
  healer: { atk: 3, hp: 7 },
} as const;

function dojoRankLabel(xp: number): string {
  if (xp >= 300) return "Sensei";
  if (xp >= 150) return "Rising Star";
  if (xp >= 60) return "Trainee";
  return "Rookie";
}

export function FiniTile({
  fini,
  owned,
  selected,
  badge,
  onClick,
  actions,
  dance,
  bud,
}: {
  bud?: boolean;
  fini: Fini;
  owned?: boolean;
  selected?: boolean;
  badge?: string;
  onClick?: () => void;
  actions?: React.ReactNode;
  /** Animate the portrait even when not selected (defaults to `selected`). */
  dance?: boolean;
}) {
  const rarity = rarityForFini(fini);
  const perk = RARITY_PERKS[rarity.id];
  const fam = CUTE_FAMILY[fini.family];
  const role = ROLE_META[fini.role];
  const name = displayFiniName(fini);
  const stats = BASE_STATS[fini.role];
  const move = MOVES[DEFAULT_MOVE_FOR_ROLE[fini.role]];
  const fave = FAVES[fini.family];
  const snack = fave ? SNACKS[fave.item] : null;
  const beats = BEATS[fini.family].map((x) => CUTE_FAMILY[x.family].name).join(", ");
  const weak = FAMILIES.filter((o) => whyStrong(o, fini.family))
    .map((o) => CUTE_FAMILY[o].name)
    .join(", ");

  const xp = useDojoCareer((s) => s.xpByToken[fini.tokenId] ?? 0);
  const mvp = useDojoCareer((s) => s.starsByToken[fini.tokenId] ?? 0);
  const bond = useDojoCareer((s) => s.bonds[fini.tokenId] ?? 0);

  function onMove(e: React.MouseEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / Math.max(1, r.width)) * 100;
    const y = ((e.clientY - r.top) / Math.max(1, r.height)) * 100;
    e.currentTarget.style.setProperty("--mx", `${x.toFixed(1)}%`);
    e.currentTarget.style.setProperty("--my", `${y.toFixed(1)}%`);
  }

  return (
    <article
      className={`loft-card poke-card rarity-${rarity.id}${selected ? " is-selected" : ""}${onClick ? " is-clickable" : ""}${bud ? " is-bud" : ""}`}
      style={{ "--fam": fam.color } as CSSProperties}
      onMouseMove={onMove}
      onClick={onClick}
    >
      {/* Classic trading card top bar */}
      <div className="poke-top">
        <strong className="poke-name">{name}</strong>
        <span className="poke-hp">
          <span className="poke-lv">Lv {levelFromXp(xp)}</span>
          <em>HP</em> {stats.hp}
        </span>
      </div>

      {/* Live 3D portrait window (stays aligned under .portrait-layer) */}
      {bud && <span className="poke-bud" aria-label="Your best bud">💛 Best bud</span>}
      <div className="loft-card__art poke-art">
        <Suspense fallback={null}>
          <Portrait f={fini} dance={dance ?? selected} rarity={rarity.id} />
        </Suspense>
        <span className="loft-rarity" style={{ background: rarity.bg, color: rarity.fg }}>
          {rarity.emoji} {rarity.label}
        </span>
        {badge && <span className="loft-badge">{badge}</span>}
      </div>

      {/* Type line */}
      <div className="poke-type">
        <span>
          {role.icon} {role.name} · {fam.name}
        </span>
        <span className="poke-no">#{fini.tokenId}</span>
      </div>

      {/* Move & stats box */}
      <div className="poke-move">
        <div className="poke-move__row">
          <span>
            <i>{move.icon}</i> <b>{move.name}</b>
          </span>
          <span className="poke-atk">⚔ {stats.atk}</span>
        </div>
        <small>{move.summary}</small>
      </div>

      {/* Every card keeps this slot, so all cards are the same size; Finis can earn a special later. */}
      <div className={`poke-special${perk.special || perk.bonus ? "" : " is-empty"}`} title={perk.special?.summary}>
        {perk.special ? (
          <div className="poke-special__move">
            <i>{perk.special.icon}</i> <b>{perk.special.name}</b>
            <small>{perk.special.summary}</small>
          </div>
        ) : (
          <div className="poke-special__move">
            <i>✧</i> <b>Special move</b>
            <small>Not unlocked yet. Keep playing together!</small>
          </div>
        )}
        <span className="poke-special__bonus">
          {perk.bonus ? `✦ ${rarity.label} bonus: ${perk.bonus}` : "✦ No bonus yet"}
        </span>
      </div>

      <div className="poke-fave" title={fave?.why}>
        {snack ? (
          <>
            ♥ Loves{" "}
            <b>
              {snack.icon} {snack.name}
            </b>
          </>
        ) : (
          "♥ Favourite snack: still deciding"
        )}
      </div>

      {/* Strength / Weakness strip */}
      <div className="poke-match">
        <span>
          <b>▲</b> {beats}
        </span>
        <span>
          <b>▼</b> {weak}
        </span>
      </div>

      {owned && <VeteranStamp tokenId={fini.tokenId} />}
      {/* Career ribbon for owned Finis */}
      {owned && (
        <div className="poke-career">
          <span>{dojoRankLabel(xp)}</span>
          <span>·</span>
          <span>{bondTitle(bond)}</span>
          {mvp > 0 && <span>· ⭐ {mvp}</span>}
          <span>· {xp} XP</span>
        </div>
      )}

      {actions && (
        <div className="loft-card__actions" onClick={(e) => e.stopPropagation()}>
          {actions}
        </div>
      )}
    </article>
  );
}

export function TradePage() {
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
  const [matTab, setMatTab] = useState<"all" | "can" | "mine">("all");
  const ePill = (id: number) => {
    const e = energy.energyOf(id);
    return e === 0 ? `💤 wakes in ${formatWait(msToNext(energy.energy[id], Date.now()))}` : `⚡ ${e}/${MAX_ENERGY}`;
  };
  const offerCard = (id: number) => {
    setPickedGive(id);
    document.getElementById("trade-mat")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const [pickedGive, setPickedGive] = useState<number | null>(null);
  const mat = useTradeMat();
  const locked = mat.online && (mat.busy || !mat.ready);
  // Packs open on this device when the online service isn't reachable.
  const packServer = mat.online && mat.ready;
  const [opening, setOpening] = useState(false);
  const [requested, setWant] = useState<number | null>(null);
  const [limit, setLimit] = useState(4);
  const [toast, setToast] = useState<string | null>(null);

  const activeTeam = (starters ?? []).map((id) => byId.get(id)).filter((f): f is Fini => !!f);
  const benchTeam = bench.map((id) => byId.get(id)).filter((f): f is Fini => !!f);

  const owned = [...(starters ?? []), ...bench];
  const give = pickedGive && owned.includes(pickedGive) ? pickedGive : null;
  const want = requested && !owned.includes(requested) ? requested : null;
  const benchFull = MAX_BENCH - bench.length < BONUS_PACK_SIZE;
  // Once the server owns this account's cards, a pack opened only on this device would be lost at the next sync.
  const packBlocked = !packServer && serverOwnsCards(accountId ?? null);
  const canBuyPack = stars >= PACK_COST_STARS && !benchFull && !packBlocked && !(packServer && mat.busy);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }

  async function handleSwap(activeId: number) {
    if (pickedBench == null) {
      if (activeId !== bestBud) setPickedGive(pickedGive === activeId ? null : activeId);
      return;
    }
    if (activeId === bestBud) {
      flash("Your best bud always stays on the team. Pick another seat to swap.");
      return;
    }
    const a = byId.get(activeId);
    const b = byId.get(pickedBench);
    if (mat.online) {
      if (locked || !(await sendTrade({ action: "swap", giving: activeId, wanted: pickedBench }))) return;
    } else swapWithBench(activeId, pickedBench);
    setPickedBench(null);
    if (a && b) flash(`Swapped ${displayFiniName(b)} onto the dojo mat for ${displayFiniName(a)}!`);
  }

  const [shake, setShake] = useState<{ give: number; want: number; swap: boolean } | null>(null);
  // Dev-only: /collection?shakedemo=swap|post plays the handshake without trading.
  useEffect(() => {
    const demo = import.meta.env.DEV && new URLSearchParams(location.search).get("shakedemo");
    if (demo && starters) setShake({ give: starters[1], want: starters[2], swap: demo === "swap" });
  }, [starters]);
  async function confirmTrade(giving: number, wanted: number, listing?: string) {
    const a = byId.get(giving)!,
      b = byId.get(wanted)!;
    const prompt = listing ? "Swap now?" : "Post this instant swap? A player can accept while you’re away.";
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
      setPickedBench(null);
      setWant(null);
      flash(listing ? "Swap complete!" : "Offer posted!");
      setShake({ give: giving, want: wanted, swap: !!listing });
      setTimeout(() => setShake(null), 2600);
    }
  }

  async function handleRelease(benchId: number) {
    const f = byId.get(benchId)!;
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
    setPickedGive(null);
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
        <div className="loft-inner" style={{ textAlign: "center", paddingTop: 96 }}>
          <h1>Tea Loft & Trade Mat</h1>
          <p className="loft-lead">Open your starter pack first so your three Finis have a home upstairs.</p>
          <Link to="/start" className="loft-btn is-vermilion">
            Go to starter pack →
          </Link>
        </div>
      </main>
    );
  }

  // While a pack opens, only the pack screen is on the page, so no other card's 3D portrait shows through it.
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
                  <span className="mat-shake__hands" aria-hidden="true">🤝</span>
                  <b className="mat-shake__title">{shake.swap ? `${byId.get(shake.want)?.name} is yours!` : "Offer on the table!"}</b>
                </div>
      </main>
    );
  if (opening)
    return (
      <main className="loft-page is-pack-open">
        <Suspense fallback={null}>
          <PortraitCanvas />
        </Suspense>
        <PackOpening
          open={openPack}
          label={`${BONUS_PACK_SIZE} new Finis`}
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
          aria-label={canBuyPack ? "Rip open a 3-Fini pack" : `Pack locked: needs ${PACK_COST_STARS} stars`}
        >
          <div className="booster-pack__top">TEAR HERE ✂</div>
          <div className="booster-pack__body">
            <span className="booster-pack__tag">SERIES 1</span>
            <div className="booster-pack__emblem" aria-hidden="true">{canBuyPack ? "✨" : "🔒"}</div>
            <div className="booster-pack__logo">fini</div>
            <div className="booster-pack__stars">{BONUS_PACK_SIZE} random Finis</div>
          </div>
        </button>
        <div className="pack-shop__text">
          <span className="pack-shop__tag">Pack shop</span>
          <h2>{canBuyPack ? "A pack is ready to rip!" : benchFull ? "Your binder is full" : packBlocked ? "Packs are napping" : "Save up for a pack"}</h2>
          <p>
            {packBlocked
              ? "We can't reach the card keeper right now, so packs are paused to keep your new Finis safe. Try again in a moment."
              : benchFull
              ? "Make room in your binder (trade or retire a card) to open another pack."
              : `Three random Finis inside, of any rarity. Earn ⭐ by battling, winning cups and getting great grades.`}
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
              Every Fini you own lives here. Pick your team of three, keep up to {MAX_BENCH} more in your binder,
              open packs with the stars you earn in battles, and swap cards with other players.
            </p>
          </div>
          <div className="loft-wallet">
            <div className="loft-pill">
              <span>Dojo Stars</span>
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

        {/* ── Active Trio ── */}
        <section className="loft-section">
          <div className="loft-section__head">
            <h2>Your team</h2>
            <span>
              {pickedBench != null
                ? "Tap a seat below to swap them with your loft pick"
                : pickedGive != null
                  ? "Now pick a Trade Mat friend below — or tap again to cancel"
                  : "Your best bud always stays. Tap another to offer it on the Trade Mat"}
            </span>
          </div>
          <div className="loft-grid is-3">
            {activeTeam.map((f, i) => (
              <FiniTile
                key={f.tokenId}
                fini={f}
                owned
                selected={pickedGive === f.tokenId}
                bud={f.tokenId === bestBud}
                badge={
                  (f.tokenId === bestBud ? "Always on team · " : pickedBench != null ? "Swap here · " : `Seat ${i + 1} · `) +
                  ePill(f.tokenId)
                }
                onClick={() => handleSwap(f.tokenId)}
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
                  Save up to ⭐ {PACK_COST_STARS} Dojo Stars to open a pack of {BONUS_PACK_SIZE} new Finis.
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
                    selected={pickedBench === f.tokenId || pickedGive === f.tokenId}
                    badge={"In binder · " + ePill(f.tokenId)}
                    onClick={() => {
                      setPickedGive(pickedGive === f.tokenId ? null : f.tokenId);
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
                        {mat.signed && (
                          <button type="button" className="loft-mini is-trade" onClick={() => offerCard(f.tokenId)}>
                            Offer to trade
                          </button>
                        )}
                        <button
                          type="button"
                          className="loft-mini"
                          disabled={locked}
                          onClick={() => handleRelease(f.tokenId)}
                          title={`Retire for ${value} Dojo Stars`}
                        >
                          +{value} ⭐
                        </button>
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

        <section className="loft-section" id="trade-mat">
          <div className="loft-section__head">
            <h2>1-for-1 Trade Mat</h2>
            {mat.signed && (
              <button className="loft-btn" disabled={mat.busy} onClick={() => void sendTrade()}>
                Refresh ↻
              </button>
            )}
          </div>
          {!mat.signed ? (
            <p className="loft-lead">
              Player swaps need a saved account. <Link to="/start?login=1">Sign in to trade →</Link>
            </p>
          ) : (
            <>
              <div className={`mat-table${give && want ? " is-ready" : ""}`}>
                <div className="mat-table__top">
                  <div className="mat-table__slot is-give">
                    <span className="mat-table__label">You throw down</span>
                    {give ? (
                      <div key={give} className="mat-table__card is-left"><FiniTile fini={byId.get(give)!} owned /></div>
                    ) : (
                      <button type="button" className="mat-table__ghost" onClick={() => document.getElementById("mat-give")?.focus()}>
                        <b>🃏</b>Pick a card from your binder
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
                    {[...activeTeam, ...benchTeam].filter((f) => f.tokenId !== bestBud).map((f) => (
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
                  Post offer
                </button>
              </div>
              <p className="loft-lead">
                Anyone with the requested Fini can accept instantly. You can cancel an open offer. Your medals
                and memories stay with you.
              </p>
              {give && (
                <p className="mat-picked">Offering <b>{displayFiniName(byId.get(give)!)}</b>. Now choose who you'd like in return.</p>
              )}
              <div className="binder-filters" role="tablist" aria-label="Which offers">
                {([["all", "Up for trade"], ["can", "You can accept"], ["mine", "Your offers"]] as const).map(([k, l]) => (
                  <button key={k} className={matTab === k ? "is-on" : ""} onClick={() => setMatTab(k)}>{l}</button>
                ))}
              </div>
              {mat.ready && !mat.offers.length && <p>The mat is clear. Offer one of your cards to start it off!</p>}
              <div className="mat-deals">
                {mat.offers
                  .filter((o) => matTab === "all" || (matTab === "mine" ? o.mine : !o.mine && owned.includes(o.want) && !owned.includes(o.give) && o.want !== bestBud))
                  .slice(0, limit).map((o) => {
                  const canSwap = owned.includes(o.want) && !owned.includes(o.give) && o.want !== bestBud;
                  return (
                    <div key={o.id} className={`mat-deal${o.mine ? " is-mine" : canSwap ? " is-match" : ""}`}>
                    <div className="mat-deal__side">
                      <span className="mat-deal__label">{o.mine ? "You're offering" : "On offer"}</span>
                      <FiniTile fini={byId.get(o.give)!} owned={owned.includes(o.give)} />
                    </div>
                    <span className="mat-deal__swap" aria-hidden="true">⇄</span>
                    <div className="mat-deal__side">
                      <span className="mat-deal__label">{o.mine ? "You want" : canSwap ? "They want yours" : "They want"}</span>
                      <FiniTile fini={byId.get(o.want)!} owned={owned.includes(o.want)} />
                    </div>
                    <div className="mat-deal__action">
                        <button
                          className="loft-mini is-trade"
                          disabled={locked || (!o.mine && !canSwap)}
                          onClick={() =>
                            o.mine
                              ? void sendTrade({ action: "cancel", listing: o.id })
                              : void confirmTrade(o.want, o.give, o.id)
                          }
                        >
                          {o.mine
                            ? "Cancel this offer"
                            : owned.includes(o.give)
                              ? "You already have this one"
                              : canSwap
                                ? `Swap your ${byId.get(o.want)?.name} for ${byId.get(o.give)?.name} →`
                                : `You need ${byId.get(o.want)?.name} to accept`}
                        </button>
                    </div>
                    </div>
                  );
                })}
              </div>
              {limit < mat.offers.length && (
                <button className="loft-btn" onClick={() => setLimit(limit + 4)}>
                  More offers
                </button>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
