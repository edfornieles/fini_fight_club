/**
 * Phygital plushie tag unboxing — `/adopt/:code`.
 *
 * Designed for the woven QR / NFC tag inside each physical Fini plushie.
 * Tap the tag → unwrap the box → meet the 3D digital twin → name it and pick
 * what it feels → open its live home-screen widget or take it to the clearing.
 */
import { countOnce } from "../lib/visits";
import { Suspense, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Fini3DPreview } from "../components/Fini3DPreview";
import { CareBurst } from "../components/FiniCare";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { resolvePlushieCode } from "../lib/plushies";
import { useFiniNames } from "../state/finiNamesStore";
import { useMoodLinks } from "../state/moodLinkStore";
import "./adopt.css";

const QUICK_LINKS = [
  { id: "daycycle", emoji: "🌙", label: "Cozy clock", link: { sourceId: "daycycle", config: {} } },
  { id: "weather", emoji: "🌤️", label: "London sky", link: { sourceId: "weather", config: { city: "London" } } },
  { id: "sports", emoji: "⚽", label: "Arsenal", link: { sourceId: "sports", config: { team: "Arsenal" } } },
] as const;

export function AdoptPage() {
  const { code } = useParams<{ code?: string }>();
  const navigate = useNavigate();
  const { edition, fini } = resolvePlushieCode(code);
  const existingName = useFiniNames((s) => s.namesByToken[String(fini.tokenId)] ?? "");
  const setName = useFiniNames((s) => s.setName);
  const setLink = useMoodLinks((s) => s.setLink);

  const [opened, setOpened] = useState(false);
  const [nameDraft, setNameDraft] = useState(existingName || fini.name);
  const [chosenLink, setChosenLink] = useState<string>(edition.defaultLink.sourceId);

  const family = CUTE_FAMILY[fini.family];

  function finishAndOpenWidget() {
    const clean = nameDraft.trim();
    setName(fini.tokenId, clean === fini.name ? "" : clean);
    const picked = QUICK_LINKS.find((q) => q.id === chosenLink)?.link ?? edition.defaultLink;
    setLink(fini.tokenId, picked);
    void countOnce("spark");
    navigate(`/widget/${fini.tokenId}`);
  }

  return (
    <main className="adopt-page">
      <div className="adopt-card">
        <span className="adopt-badge">🎁 {edition.edition}</span>

        {!opened ? (
          <>
            <h1>A plushie twin is waiting</h1>
            <p className="adopt-sub">
              Tap the box to wake up your digital {family.name} companion and bring it to life on your phone.
            </p>
            <button
              type="button"
              className="adopt-box"
              style={{ background: edition.color }}
              onClick={() => setOpened(true)}
              aria-label="Open plushie box"
            >
              <span className="adopt-box__emoji" aria-hidden="true">🎀</span>
              Tap to unwrap
            </button>
            <p className="adopt-note">
              Tag preview: <code>{edition.code}</code> · single-use claim verification connects before launch.
            </p>
          </>
        ) : (
          <>
            <div className="adopt-stage" style={{ background: edition.color }}>
              <Suspense fallback={null}>
                <Fini3DPreview tokenId={fini.tokenId} mood="happy" interactive={false} aura />
              </Suspense>
              <CareBurst action="pet" />
            </div>

            <h1>Meet {nameDraft.trim() || fini.name}!</h1>
            <p className="adopt-sub">{edition.tagline}</p>
            <div className="adopt-meta">
              {family.emoji} {family.name} · Loves {edition.loves.toLowerCase()}
            </div>

            <div className="adopt-field">
              <label htmlFor="adopt-name">Name your plushie twin</label>
              <input
                id="adopt-name"
                value={nameDraft}
                maxLength={24}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder={fini.name}
              />
            </div>

            <div className="adopt-field">
              <label>What should it feel first?</label>
              <div className="adopt-choices">
                {QUICK_LINKS.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    className={`adopt-choice${chosenLink === q.id ? " is-on" : ""}`}
                    onClick={() => setChosenLink(q.id)}
                  >
                    <span aria-hidden="true">{q.emoji}</span>
                    {q.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="adopt-actions">
              <button type="button" className="adopt-btn adopt-btn--primary" onClick={finishAndOpenWidget}>
                Open my home widget →
              </button>
              <Link to={`/fini/${fini.tokenId}`} className="adopt-btn adopt-btn--soft">
                Customize mood & diary
              </Link>
              <Link to="/start" className="adopt-note">
                Or take friends to the clearing →
              </Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
