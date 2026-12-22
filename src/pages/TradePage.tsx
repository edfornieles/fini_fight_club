import { VeteranStamp } from "../components/VeteranStamp";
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
import { roster, type Fini } from "../game/run/roster";
import { useTradeMat, sendTrade } from "../state/tradeMat";
import { ROLE_META } from "../game/familyRoles";
import { FAVES, MOVES, SNACKS } from "../game/dojo";
import { BEATS, FAMILIES, whyStrong } from "../game/dojo/matchups";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { rarityForFini } from "../lib/packRarity";
import { displayFiniName } from "../state/finiNamesStore";
import { bondTitle, useDojoCareer } from "../state/dojoStore";
import {
  BONUS_PACK_SIZE,
  MAX_BENCH,
  PACK_COST_STARS,
  STARS_BY_RARITY,
  useAccount,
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

function FiniTile({
  fini,
  owned,
  selected,
  badge,
  onClick,
  actions,
}: {
  fini: Fini;
  owned?: boolean;
  selected?: boolean;
  badge?: string;
  onClick?: () => void;
  actions?: React.ReactNode;
}) {
  const rarity = rarityForFini(fini);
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
      className={`loft-card poke-card rarity-${rarity.id}${selected ? " is-selected" : ""}${onClick ? " is-clickable" : ""}`}
      style={{ "--fam": fam.color } as CSSProperties}
      onMouseMove={onMove}
      onClick={onClick}
    >
      {/* Classic trading card top bar */}
      <div className="poke-top">
        <strong className="poke-name">{name}</strong>
        <span className="poke-hp">
          <em>HP</em> {stats.hp}
        </span>
      </div>

      {/* Live 3D portrait window (stays aligned under .portrait-layer) */}
      <div className="loft-card__art poke-art">
        <Suspense fallback={null}>
          <Portrait f={fini} dance={selected} rarity={rarity.id} />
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

      {snack && (
        <div className="poke-fave" title={fave.why}>
          ♥ Loves{" "}
          <b>
            {snack.icon} {snack.name}
          </b>
        </div>
      )}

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
  const [pickedGive, setPickedGive] = useState<number | null>(null);
  const mat = useTradeMat();
  const locked = mat.online && (mat.busy || !mat.ready);
  const [requested, setWant] = useState<number | null>(null);
  const [limit, setLimit] = useState(4);
  const [toast, setToast] = useState<string | null>(null);

  const activeTeam = (starters ?? []).map((id) => byId.get(id)).filter((f): f is Fini => !!f);
  const benchTeam = bench.map((id) => byId.get(id)).filter((f): f is Fini => !!f);

  const owned = [...(starters ?? []), ...bench];
  const give = pickedGive && owned.includes(pickedGive) ? pickedGive : null;
  const want = requested && !owned.includes(requested) ? requested : null;
  const benchFull = MAX_BENCH - bench.length < BONUS_PACK_SIZE;
  const canBuyPack = stars >= PACK_COST_STARS && !benchFull && !locked;

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }

  async function handleSwap(activeId: number) {
    if (pickedBench == null) {
      setPickedGive(pickedGive === activeId ? null : activeId);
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

  async function handlePack() {
    const added = mat.online
      ? (await sendTrade({ action: "pack" }))?.cards.slice(-BONUS_PACK_SIZE)
      : buyBonusPack();
    if (added?.length) flash("Welcome " + added.map((id) => byId.get(id)?.name).join(", ") + "!");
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

  return (
    <main className="loft-page">
      <Suspense fallback={null}>
        <PortraitCanvas />
      </Suspense>

      <div className="loft-inner">
        <header className="loft-head">
          <div>
            <Link to="/start" className="loft-back">
              ← Back to Dojo
            </Link>
            <h1>Tea Loft & Trade Mat</h1>
            <p className="loft-lead">
              Keep your active trio downstairs on the tatami mat, rest up to {MAX_BENCH} spares upstairs with
              tea, or swap 1-for-1 on the mat.
            </p>
          </div>
          <div className="loft-wallet">
            <div className="loft-pill">
              <span>Dojo Stars</span>
              <strong>⭐ {stars}</strong>
            </div>
            <div className="loft-pill">
              <span>Tea Loft</span>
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
            <h2>Active Trio (downstairs)</h2>
            <span>
              {pickedBench != null
                ? "Tap a seat below to swap them with your loft pick"
                : pickedGive != null
                  ? "Now pick a Trade Mat friend below — or tap again to cancel"
                  : "Tap any Fini to offer on the Trade Mat"}
            </span>
          </div>
          <div className="loft-grid is-3">
            {activeTeam.map((f, i) => (
              <FiniTile
                key={f.tokenId}
                fini={f}
                owned
                selected={pickedGive === f.tokenId}
                badge={pickedBench != null ? "Swap here" : `Seat ${i + 1}`}
                onClick={() => handleSwap(f.tokenId)}
              />
            ))}
          </div>
        </section>

        {/* ── Tea Loft Bench + Bonus Pack CTA ── */}
        <section className="loft-section">
          <div className="loft-section__head">
            <h2>
              Tea Loft (your bench · {bench.length}/{MAX_BENCH})
            </h2>
            <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
              <div className="loft-pack-bar" aria-label="Progress toward next pack">
                <div className="loft-pack-bar__meta">
                  <span>Earn ⭐ by battling in the Dojo</span>
                  <span>
                    {Math.min(stars, PACK_COST_STARS)} / {PACK_COST_STARS} ⭐
                  </span>
                </div>
                <div className="loft-pack-bar__track">
                  <i style={{ width: `${Math.min(100, Math.round((stars / PACK_COST_STARS) * 100))}%` }} />
                </div>
              </div>
              <button
                type="button"
                className="loft-btn is-vermilion"
                disabled={!canBuyPack}
                onClick={handlePack}
              >
                {benchFull
                  ? "Make room for 3 friends"
                  : `Open ${BONUS_PACK_SIZE}-Fini Pack · ⭐ ${PACK_COST_STARS}`}
              </button>
            </div>
          </div>

          {benchTeam.length === 0 ? (
            <div className="loft-empty">
              <span aria-hidden="true">🫖</span>
              <div>
                <strong>The tea loft is quiet right now</strong>
                <p>
                  Save up to ⭐ {PACK_COST_STARS} Dojo Stars to invite {BONUS_PACK_SIZE} new friends upstairs.
                  You can swap them onto your active trio anytime.
                </p>
              </div>
            </div>
          ) : (
            <div className="loft-grid is-3">
              {benchTeam.map((f) => {
                const value = STARS_BY_RARITY[rarityForFini(f).id];
                return (
                  <FiniTile
                    key={f.tokenId}
                    fini={f}
                    owned
                    selected={pickedBench === f.tokenId || pickedGive === f.tokenId}
                    badge="Resting"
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
                          {pickedBench === f.tokenId ? "Pick seat ↑" : "Swap in"}
                        </button>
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

        <section className="loft-section">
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
              <div className="mat-compose">
                <label>
                  Offer
                  <select value={give ?? ""} onChange={(e) => setPickedGive(Number(e.target.value) || null)}>
                    <option value="">Choose yours</option>
                    {[...activeTeam, ...benchTeam].map((f) => (
                      <option key={f.tokenId} value={f.tokenId}>
                        {displayFiniName(f)} #{f.tokenId}
                      </option>
                    ))}
                  </select>
                </label>
                <span>⇄</span>
                <label>
                  Ask for
                  <select value={want ?? ""} onChange={(e) => setWant(Number(e.target.value) || null)}>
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
              {mat.ready && !mat.offers.length && <p>The mat is clear. Post the first offer!</p>}
              <div className="loft-grid is-4">
                {mat.offers.slice(0, limit).map((o) => {
                  const canSwap = owned.includes(o.want) && !owned.includes(o.give);
                  return (
                    <FiniTile
                      key={o.id}
                      fini={byId.get(o.give)!}
                      badge={o.mine ? "Your offer" : "Player offer"}
                      actions={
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
                            ? "Cancel · seeking"
                            : owned.includes(o.give)
                              ? "Already owned · wants"
                              : canSwap
                                ? "Give"
                                : "Needs"}{" "}
                          {byId.get(o.want)?.name} #{o.want}
                        </button>
                      }
                    />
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
