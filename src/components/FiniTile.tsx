/** A Finiboo as a card: the picture first, on the colour its clan was painted on, then the one line that matters.
 *  Moves, matchups and history are a tap away. */
import { lazy, Suspense, type CSSProperties, type ReactNode } from "react";
import { ItemIcon } from "./ItemIcon";
import { FAVES, MOVES, SNACKS } from "../game/dojo";
import { BEATS, FAMILIES, whyStrong } from "../game/dojo/matchups";
import { ROLE_META } from "../game/familyRoles";
import type { Fini } from "../game/run/roster";
import { clanColor } from "../lib/clanColor";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { rarityForFini, RARITY_PERKS } from "../lib/packRarity";
import { bondTitle, recordFor, useDojoCareer } from "../state/dojoStore";
import { displayFiniName } from "../state/finiNamesStore";
import { levelFromXp } from "../state/finiRecords";
import "../styles/finiboo.css";
import "./finiTile.css";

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

export function FiniTile({ fini, owned, selected, note, onPick, actions, dance, bud, details = true }: {
  fini: Fini;
  owned?: boolean;
  /** Their person's favourite. */
  bud?: boolean;
  selected?: boolean;
  /** A few words under the name, such as their energy. */
  note?: string;
  /** Pressing the picture. */
  onPick?: { label: string; go: () => void };
  actions?: ReactNode;
  /** Animate the portrait even when not selected (defaults to `selected`). */
  dance?: boolean;
  /** Offer moves, matchups and history under the card. */
  details?: boolean;
}) {
  const rarity = rarityForFini(fini), perk = RARITY_PERKS[rarity.id];
  const role = ROLE_META[fini.role], stats = BASE_STATS[fini.role], move = MOVES[DEFAULT_MOVE_FOR_ROLE[fini.role]];
  const fave = FAVES[fini.family], snack = fave ? SNACKS[fave.item] : null;
  const career = useDojoCareer(), record = recordFor(career, fini.tokenId);
  const family = (k: Fini["family"]) => CUTE_FAMILY[k].name;
  const art = <Suspense fallback={null}><Portrait f={fini} dance={dance ?? selected} rarity={rarity.id} /></Suspense>;

  return (
    <article className={`card${selected ? " is-selected" : ""}`} data-rarity={rarity.id} style={{ "--fb-theirs": clanColor(fini.clan) } as CSSProperties}>
      {onPick ? <button type="button" className="card__art" aria-label={onPick.label} aria-pressed={selected} onClick={onPick.go}>{art}</button> : <div className="card__art">{art}</div>}
      <h3>{displayFiniName(fini)}</h3>
      <p>{bud ? "Your favourite. " : ""}{rarity.label} {role.name.toLowerCase()}, {family(fini.family)}</p>
      {note && <p className="card__quiet">{note}</p>}
      {actions && <div className="card__actions">{actions}</div>}
      {details && (
        <details>
          <summary>Moves and matchups</summary>
          <dl>
            <div><dt>Level</dt><dd>{levelFromXp(career.xpByToken[fini.tokenId] ?? 0)}</dd></div>
            <div><dt>Health, attack</dt><dd>{stats.hp}, {stats.atk}{perk.bonus && ` (${perk.bonus.replace(" · ", ", ")})`}</dd></div>
            <div><dt>Move</dt><dd><ItemIcon id={move.id} /> <b>{move.name}.</b> {move.summary}</dd></div>
            {perk.special && <div><dt>Special</dt><dd><b>{perk.special.name}.</b> {perk.special.summary}</dd></div>}
            <div><dt>Strong against</dt><dd>{BEATS[fini.family].map((x) => family(x.family)).join(", ")}</dd></div>
            <div><dt>Watch out for</dt><dd>{FAMILIES.filter((o) => whyStrong(o, fini.family)).map(family).join(", ")}</dd></div>
            {snack && <div><dt>Loves</dt><dd><ItemIcon id={snack.id} /> {snack.name}</dd></div>}
            {owned && <div><dt>Battles won</dt><dd>{record.fought ? `${record.won} of ${record.fought}` : "None yet"}</dd></div>}
            {owned && (career.cupsByToken[fini.tokenId] ?? 0) > 0 && <div><dt>Cups won</dt><dd>{career.cupsByToken[fini.tokenId]}</dd></div>}
            {owned && <div><dt>You two</dt><dd>{bondTitle(career.bonds[fini.tokenId] ?? 0)}</dd></div>}
            <div><dt>Number</dt><dd>{fini.tokenId}</dd></div>
          </dl>
        </details>
      )}
    </article>
  );
}
