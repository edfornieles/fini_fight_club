/** Snack bag for the Dojo: shows each team member's energy (and who's
 *  exhausted) and lets you feed them a treat from your pantry right here. */
import { useState } from "react";
import { Link } from "react-router-dom";
import { MAX_ENERGY, PANTRY_SNACKS, formatWait, msToNext, type SnackKind } from "../game/energy";
import { useEnergy } from "../state/energyStore";
import { useHome } from "../state/homeStore";
import { feedsLeft } from "../world/home";
import { ItemIcon } from "./ItemIcon";
import "./snackBag.css";

const TREATS = Object.keys(PANTRY_SNACKS) as SnackKind[];

export function SnackBag({ team, title = "Snack bag", compact }: { team: { tokenId: number; name: string }[]; title?: string; compact?: boolean }) {
  const e = useEnergy();
  const [pick, setPick] = useState<SnackKind | null>(null);
  const [note, setNote] = useState("");
  const owned = TREATS.filter((k) => (e.pantry[k] ?? 0) > 0);
  const home = useHome((s) => s.home);
  /** The first three treats a day are welcome even when they're full. */
  const hungry = (id: number) => e.energyOf(id) < MAX_ENERGY || feedsLeft(home, id) > 0;
  const allFull = !team.some((m) => hungry(m.tokenId));
  const say = (t: string) => {
    setNote(t);
    setTimeout(() => setNote(""), 2400);
  };
  function feed(id: number, name: string) {
    if (!pick) return;
    const t = PANTRY_SNACKS[pick];
    if (t.team) {
      say(e.feedTeam(team.map((m) => m.tokenId)) ? `Picnic! Everyone +${t.energy} ⚡` : "Everyone's full. Treat saved!");
    } else {
      const got = e.feed(id, pick);
      say(got ? `${name} loved the ${t.name.toLowerCase()}${got.energy ? ` +${got.energy} ⚡` : ""}${got.closer ? ` +${got.closer} 💗` : ""}` : `${name} is full. Treat saved!`);
    }
    if ((useEnergy.getState().pantry[pick] ?? 0) <= 0) setPick(null);
  }

  return (
    <aside className={`snack-bag${compact ? " is-compact" : ""}`} aria-label={title}>
      <b className="snack-bag__title">🎒 {title}</b>
      <ul className="snack-bag__team">
        {team.map((m) => {
          const v = e.energyOf(m.tokenId);
          const full = !hungry(m.tokenId);
          return (
            <li key={m.tokenId}>
              <button
                type="button"
                className={`snack-bag__fini${v === 0 ? " is-tired" : ""}${pick && (!full || PANTRY_SNACKS[pick].team) ? " is-target" : ""}${full ? " is-full" : ""}`}
                disabled={!pick || (full && !PANTRY_SNACKS[pick].team)}
                onClick={() => feed(m.tokenId, m.name)}
                title={pick ? `Feed ${m.name}` : "Pick a treat first"}
              >
                <span className="snack-bag__name">{m.name}</span>
                <span className="snack-bag__bar" aria-label={`${v} of ${MAX_ENERGY} energy`}>
                  {"⚡".repeat(v)}<i>{"⚡".repeat(MAX_ENERGY - v)}</i>
                </span>
                {v >= MAX_ENERGY && <small className="is-full">Full of beans!</small>}
                {v === 0 && <small>💤 Exhausted · {formatWait(msToNext(e.energy[m.tokenId], Date.now()))}</small>}
              </button>
            </li>
          );
        })}
      </ul>
      {allFull ? (
        <p className="snack-bag__empty">Everyone's full of energy ⚡ Save your {owned.length ? "treats" : "appetite"} for after a cup!</p>
      ) : owned.length ? (
        <div className="snack-bag__treats" role="radiogroup" aria-label="Pick a treat">
          {owned.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={pick === k}
              className={pick === k ? "is-on" : ""}
              onClick={() => setPick(pick === k ? null : k)}
              title={`${PANTRY_SNACKS[k].name}: ${PANTRY_SNACKS[k].team ? `+${PANTRY_SNACKS[k].energy} ⚡ whole team` : `+${PANTRY_SNACKS[k].energy} ⚡`}`}
            >
              <ItemIcon id={k} /><small>×{e.pantry[k]}</small>
            </button>
          ))}
        </div>
      ) : (
        <p className="snack-bag__empty">No treats yet. <Link to="/pantry">Visit the Pantry →</Link></p>
      )}
      <small className="snack-bag__hint" role="status">{note || (allFull ? "" : pick ? (PANTRY_SNACKS[pick].team ? "Tap anyone to share the picnic" : "Now tap who to feed") : owned.length ? "Pick a treat, then tap a Finiboo" : "")}</small>
    </aside>
  );
}
