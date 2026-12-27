/** Full-screen pack opening: tap the sealed booster to tear it, then flip each
 *  card to meet the new Finis. `open` is called on the tear and returns the
 *  token ids inside (empty = it couldn't open). */
import { lazy, Suspense, useState, type CSSProperties, type ReactNode } from "react";
import { roster } from "../game/run/roster";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { rarityForFini } from "../lib/packRarity";
import "../pages/start.css";
import "./packOpening.css";

const Portrait = lazy(() => import("./three/RunPortraits").then((m) => ({ default: m.Portrait })));
const byId = new Map(roster.map((f) => [f.tokenId, f]));

export function PackOpening({ open, onClose, label = "3 new Finiboos", renderCard }: {
  /** Draws the full card for the front face (falls back to a portrait). */
  renderCard?: (id: number) => ReactNode;
  open: () => Promise<number[]> | number[];
  onClose: (ids: number[]) => void;
  label?: string;
}) {
  const [stage, setStage] = useState<"sealed" | "ripping" | "cards">("sealed");
  const [ids, setIds] = useState<number[]>([]);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [error, setError] = useState("");

  async function tear() {
    if (stage !== "sealed") return;
    setStage("ripping");
    const got = await open();
    if (!got.length) {
      setError("This pack couldn't open just now. Your stars are safe.");
      setStage("sealed");
      return;
    }
    setIds(got);
    setTimeout(() => setStage("cards"), 700);
  }
  const done = flipped.length >= ids.length && ids.length > 0;

  return (
    <div className="pack-open" role="dialog" aria-modal="true" aria-label="Open your pack">
      <div className="pack-open__burst" aria-hidden="true" />
      {stage !== "cards" ? (
        <div className="pack-open__stage">
          <h2>{stage === "ripping" ? "Tearing…" : "Tap to tear it open!"}</h2>
          <button type="button" className={`booster-pack pack-open__pack${stage === "ripping" ? " is-ripping is-torn" : ""}`} onClick={tear} aria-label="Tear open the pack">
            <div className="booster-pack__top">TEAR HERE ✂</div>
            <div className="booster-pack__body">
              <span className="booster-pack__tag">SERIES 1</span>
              <div className="booster-pack__emblem" aria-hidden="true">✨</div>
              <img className="booster-pack__logo" src="/finiboo-logo.svg" alt="Finiboo" />
              <div className="booster-pack__stars">{label}</div>
            </div>
          </button>
          {error && <p className="pack-open__error" role="alert">{error}</p>}
          {stage === "sealed" && (
            <button type="button" className="pack-open__skip" onClick={() => onClose([])}>Not now</button>
          )}
        </div>
      ) : (
        <div className="pack-open__stage">
          <h2>{done ? "Welcome to the collection!" : "Tap each card to flip it"}</h2>
          <div className="pack-open__cards">
            {ids.map((id, i) => {
              const f = byId.get(id);
              if (!f) return null;
              const r = rarityForFini(f);
              const on = flipped.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  className={`pack-card pack-open__card${renderCard ? " is-full" : ""} rarity-${r.id}${on ? " is-revealed" : ""}${r.stars >= 2 ? ` hint-${r.id}` : ""}`}
                  style={{ "--i": i } as CSSProperties}
                  onClick={() => !on && setFlipped([...flipped, id])}
                  aria-label={on ? `${f.name}, ${r.label}` : "Flip card"}
                >
                  <div className="pack-card-inner">
                    <div className="pack-face pack-face--back" aria-hidden="true"><span>★</span><img src="/finiboo-logo.svg" alt="" /></div>
                    <div className="pack-face pack-face--front">
                      {on && renderCard ? renderCard(id) : on && (
                        <span className="starter-art" style={{ "--family": CUTE_FAMILY[f.family].color } as CSSProperties}>
                          <Suspense fallback={null}><Portrait f={f} dance /></Suspense>
                        </span>
                      )}
                    </div>
                  </div>
                  {!renderCard && <strong>{on ? f.name : "???"}</strong>}
                  {!renderCard && <small>{on ? `${r.emoji} ${r.label} · ${CUTE_FAMILY[f.family].name}` : "Tap to flip"}</small>}
                </button>
              );
            })}
          </div>
          <div className="pack-open__actions">
            {!done && <button type="button" className="pack-open__skip" onClick={() => setFlipped(ids)}>Flip all</button>}
            {done && <button type="button" className="pack-open__done" onClick={() => onClose(ids)}>Add to my binder →</button>}
          </div>
        </div>
      )}
    </div>
  );
}
