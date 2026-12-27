/** A Fini as a trading card: portrait, move, stats and matchups. */
import { lazy, Suspense, type CSSProperties } from "react";
import { ItemIcon } from "./ItemIcon";
import { VeteranStamp } from "./VeteranStamp";
import { FAVES, MOVES, SNACKS } from "../game/dojo";
import { BEATS, FAMILIES, whyStrong } from "../game/dojo/matchups";
import { ROLE_META } from "../game/familyRoles";
import type { Fini } from "../game/run/roster";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { rarityForFini, RARITY_PERKS } from "../lib/packRarity";
import { bondTitle, useDojoCareer } from "../state/dojoStore";
import { displayFiniName } from "../state/finiNamesStore";
import { levelFromXp } from "../state/finiRecords";
import "../pages/trade.css";

const Portrait = lazy(() => import("./three/RunPortraits").then((m) => ({ default: m.Portrait })));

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
      {bud && <span className="poke-bud" aria-label="Your favourite">💛 Favourite</span>}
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
            <i><ItemIcon id={move.id} /></i> <b>{move.name}</b>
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
              <ItemIcon id={snack.id} /> {snack.name}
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
          {mvp > 0 && <span>· 🏅 {mvp}</span>}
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
