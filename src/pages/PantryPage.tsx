/** The Pantry (/pantry): a cosy shop of treats that bring back energy and
 *  battle gear your team wears into their next cup. Everything costs ⭐
 *  earned by playing; nothing here can be bought with money. */
import { useState } from "react";
import { Link } from "react-router-dom";
import { roster, type Fini } from "../game/run/roster";
import { MAX_ENERGY, PANTRY_SNACKS, formatWait, msToNext, type SnackKind } from "../game/energy";
import { GEAR, GEAR_LIST, type GearId } from "../game/gear";
import { useAccount } from "../state/accountStore";
import { useEnergy } from "../state/energyStore";
import { favouriteFood } from "../world/home";
import { ItemIcon } from "../components/ItemIcon";
import { displayFiniName } from "../state/finiNamesStore";
import "./pantry.css";

const byId = new Map<number, Fini>(roster.map((f) => [f.tokenId, f]));
const TREATS = Object.keys(PANTRY_SNACKS) as SnackKind[];

export function PantryPage() {
  const { starters, bench, stars } = useAccount();
  const e = useEnergy();
  const [toast, setToast] = useState("");
  const say = (t: string) => {
    setToast(t);
    setTimeout(() => setToast(""), 2600);
  };
  const team = (starters ?? []).map((id) => byId.get(id)).filter((f): f is Fini => !!f);
  const everyone = [...team, ...bench.map((id) => byId.get(id)).filter((f): f is Fini => !!f)];
  const [feeding, setFeeding] = useState<number | null>(team[0]?.tokenId ?? null);

  if (!starters)
    return (
      <main className="pantry-page">
        <div className="pantry-inner">
          <h1>The Pantry</h1>
          <p>Pick your team first, then come back to stock up. <Link to="/start">Get started →</Link></p>
        </div>
      </main>
    );

  const energyLine = (id: number) => {
    const v = e.energyOf(id);
    return v === 0 ? `💤 wakes in ${formatWait(msToNext(e.energy[id], Date.now()))}` : `${"⚡".repeat(v)}${"·".repeat(MAX_ENERGY - v)}`;
  };

  return (
    <main className="pantry-page">
      <div className="pantry-inner">
        <header className="pantry-head">
          <div>
            <Link to="/collection" className="pantry-back">← My Collection</Link>
            <h1>The Pantry</h1>
            <p>Treats bring back energy. Gear makes your team stronger in their next cup. Everything here is paid for with stars you win by playing.</p>
          </div>
          <div className="pantry-wallet" aria-label="Your stars">
            <span>Your stars</span>
            <strong>⭐ {stars}</strong>
          </div>
        </header>
        {toast && <div className="pantry-toast" role="status">{toast}</div>}

        <section className="pantry-section">
          <h2>🍰 Treats</h2>
          <div className="pantry-shelf">
            {TREATS.map((k) => {
              const t = PANTRY_SNACKS[k];
              const have = e.pantry[k] ?? 0;
              return (
                <article key={k} className="treat">
                  <div className="treat__icon" aria-hidden="true"><ItemIcon id={k} /></div>
                  <h3>{t.name}</h3>
                  <p>{t.blurb}</p>
                  <b className="treat__effect">{t.team ? `+${t.energy} ⚡ whole team` : t.energy >= MAX_ENERGY ? "Full ⚡ refill" : `+${t.energy} ⚡`}</b>
                  <div className="treat__row">
                    <span>You have ×{have}</span>
                    <button
                      type="button"
                      disabled={stars < t.price}
                      onClick={() => e.buySnack(k) && say(`${t.name} added to your pantry!`)}
                    >
                      Buy · ⭐ {t.price}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="pantry-section">
          <h2>🥄 Feeding time</h2>
          <p className="pantry-lead">Pick a Finiboo, then tap a treat to feed them. The first three treats a day bring you closer, even when they're full, and their favourite counts double.</p>
          <div className="feed-who" role="radiogroup" aria-label="Who to feed">
            {everyone.map((f) => (
              <button
                key={f.tokenId}
                type="button"
                role="radio"
                aria-checked={feeding === f.tokenId}
                className={`feed-who__fini${feeding === f.tokenId ? " is-on" : ""}${e.energyOf(f.tokenId) === 0 ? " is-tired" : ""}`}
                onClick={() => setFeeding(f.tokenId)}
              >
                <b>{displayFiniName(f)}</b>
                <small>{energyLine(f.tokenId)}</small>
                <small>Loves <ItemIcon id={favouriteFood(f.tokenId)} /> {PANTRY_SNACKS[favouriteFood(f.tokenId)].name.toLowerCase()}</small>
              </button>
            ))}
          </div>
          <div className="feed-bowl">
            {TREATS.map((k) => {
              const t = PANTRY_SNACKS[k];
              const have = e.pantry[k] ?? 0;
              const target = feeding != null ? byId.get(feeding) : null;
              return (
                <button
                  key={k}
                  type="button"
                  className="feed-bowl__treat"
                  disabled={!have || (!t.team && !target)}
                  onClick={() => {
                    if (t.team) {
                      say(e.feedTeam(starters) ? `Picnic time! Your whole team got +${t.energy} ⚡` : "Everyone's already full. Save the picnic for later!");
                    } else if (target) {
                      const got = e.feed(target.tokenId, k);
                      say(got ? `${displayFiniName(target)} munched it${k === favouriteFood(target.tokenId) ? ", their favourite" : ""}! ${[got.energy && `+${got.energy} ⚡`, got.closer && `+${got.closer} 💗`].filter(Boolean).join(" ")}` : `${displayFiniName(target)} is already full. Your treat is saved for later.`);
                    }
                  }}
                >
                  <span aria-hidden="true"><ItemIcon id={k} /></span>
                  <small>×{have}</small>
                </button>
              );
            })}
          </div>
        </section>

        <section className="pantry-section">
          <h2>🛡️ Battle gear</h2>
          <p className="pantry-lead">Put a piece on a team member and they wear it into their next cup. It's used up when the cup starts.</p>
          <div className="pantry-shelf">
            {GEAR_LIST.map((g) => (
              <article key={g.id} className="treat is-gear">
                <div className="treat__icon" aria-hidden="true"><ItemIcon id={g.id} /></div>
                <h3>{g.name}</h3>
                <b className="treat__effect">{g.effect}</b>
                <div className="treat__row">
                  <span>In bag ×{e.gear[g.id] ?? 0}</span>
                  <button type="button" disabled={stars < g.price} onClick={() => e.buyGear(g.id) && say(`${g.name} is in your bag!`)}>
                    Buy · ⭐ {g.price}
                  </button>
                </div>
              </article>
            ))}
          </div>
          <div className="gear-team">
            {team.map((f) => {
              const on = e.equipped[f.tokenId];
              return (
                <div key={f.tokenId} className={`gear-slot${on ? " is-on" : ""}`}>
                  <b>{displayFiniName(f)}</b>
                  <span className="gear-slot__worn">{on ? <><ItemIcon id={on} /> {GEAR[on].name}</> : "Nothing on yet"}</span>
                  <select
                    aria-label={`Gear for ${displayFiniName(f)}`}
                    value={on ?? ""}
                    onChange={(ev) => e.equip(f.tokenId, (ev.target.value || null) as GearId | null)}
                  >
                    <option value="">No gear</option>
                    {GEAR_LIST.filter((g) => (e.gear[g.id] ?? 0) > 0 || on === g.id).map((g) => (
                      <option key={g.id} value={g.id}>{g.name}: {g.effect}</option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
